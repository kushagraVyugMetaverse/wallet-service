High-level overview — how the wallet microservice runs 

Container start (Docker Compose) 

You start the service with docker compose up / docker compose restart wallet. Docker creates the wallet container and mounts the project under /app inside the container. The docker-compose.yml defines how the service runs, environment variables, network, and links to mongo service (mongo:27017). 

Node process / entrypoint 

Inside the container the Node process runs your app (the entrypoint is the code the Dockerfile / package.json script points to). The Node process loads src/index.js (as implied by logs: /app/src/index.js). src/index.js is responsible for bootstrapping: 

Loading configuration / environment variables. 

Connecting to MongoDB (logs show: Connecting to MongoDB: mongodb://mongo:27017/wallet_service then MongoDB connected successfully). 

Dynamically loading model files (the code prints "Found model files:", and attempts to import the model files listed). 

Registering models with Mongoose. 

Starting the HTTP server and listening on port 3001 (wallet-service listening on 3001). 

Model loading 

src/index.js scans ./models (or imports model paths) and attempts to import each model file (for example ./models/Coin.js, ./models/Spot/Order.js, etc). Each model file should export default a Mongoose model (or register a model name via mongoose.model(...)). 

When a model file imports other modules (for example import mongooseDelete from "mongoose-delete"), Node resolves those package dependencies from node_modules inside the container. 

Mongoose / models lifecycle 

When model modules finish importing they typically call model("Name", schema) or mongoose.model("Name", schema) and that registers the model into mongoose.models. 

After model loading, the app logs the registered models (e.g., mongoose.models registered: [...]). 

The microservice also uses model hooks (pre / post) for actions like generating related Wallet documents or creating WalletLog entries. 

 
 

Concrete file map (what you have and what each file does) 

Below I list the important files you showed in your session and what role they play. Where I inferred behavior (no source shown), I mark it as inferred. 

Top-level project files 

Dockerfile — builds the container image for the microservice (installs Node, copies code, runs npm install / npm run start or similar). 

docker-compose.yml — composes the wallet service plus mongo and wiring. It sets environment values (MONGO url, NODE_ENV, ports). Note: Compose file contains version key which Docker warns is obsolete; it’s harmless but you may remove it. 

package.json — Node package metadata and scripts. Contains dependencies (e.g., mongoose, possibly express), and start script used by the container. This file controls installed node modules and runtime flags. 

Application entrypoint (inferred) 

src/index.js — application bootstrap (this is the central file you saw in logs /app/src/index.js): 

Connects to MongoDB (mongoose.connect()). 

Scans or imports the model files under ./models. 

Registers discovered models and prints Found model files: list. 

Starts the HTTP server (app.listen(3001)). 

Contains logic that prints >>> mongoose.models registered: [...] after loading. 

Why important: The errors in your logs come from this file dynamically importing the model files and failing due to module resolution issues. 

Models folder 

You listed the src/models directory; these are Mongoose model modules: 

src/models/Coin.js — Coin model. You provided the full schema. Responsibilities: 

Defines the Coin schema (name, symbol, type, supply, networks, status flags, etc). 

Hooks: pre("save") to mark wasNew, post("save") to create Wallet for each User when a coin is newly created. 

Plugins used: mongoose-delete, mongoose-hidden, mongooseMethods (from src/services/method.mongoose), and paginateService (src/services/paginate.service). 

Exports default Coin model via export default Coin;. 

src/models/Wallet.js — Wallet model (you provided a modernized standalone version). Responsibilities: 

Schema: user, coin, symbol, balance, holdBalance. 

pre("validate") hook tries to auto-populate symbol by looking up Coin (if present in mongoose.models). 

Sets _prevBalance when balance is set so that a post("save") hook can log balance changes. 

post("save") creates WalletLog when WalletLog model is available. 

Implements statics.findOneOrCreate. 

Exports mongoose.models.Wallet || mongoose.model("Wallet", walletSchema) so repeated imports are safe. 

src/models/Network.js, Address.js, Admin.js, AdminFeeTransaction.js, Adminwallet.js, BotdemoWallet.js, Botwallet.js, P2p/P2pwallet.js, Spot/Order.js, Spot/Pair.js, Spot/Trade.js, Transaction.js, User.js, WalletLog.js, WalletTransfer.js, Walletrevertlog.js, Wallettransaction.js, Walletupdates.js — model files for other domain objects. Their responsibilities are typical: define schema, any hooks or plugins, and export default models. Some of these in the microservice were missing or empty originally (you created Botwallet.js and BotdemoWallet.js). 

Services 

src/services/method.mongoose.js — helper methods / utilities to attach to schemas (mongooseMethods). You confirmed file exists. 

src/services/paginate.service.js — pagination plugin used by models. You confirmed file exists. 

node_modules / proxy package (temporary hack you created) 

node_modules/models — you attempted different approaches to make imports like import X from "models/Coin.js" work: 

You created a proxy node_modules/models/package.json and small index.js and many tiny proxy files (e.g., node_modules/models/Coin.js containing export { default } from "../../../src/models/Coin.js"; or similar). 

Some proxy files had syntax errors (missing quotes or stray chars) which produced SyntaxError: Unexpected token '.' and other module resolution errors. 

At times you used a symlink node_modules/models -> /home/.../src/models (host-side symlink), and at others you created real small proxy files inside node_modules/models. 

Why you did this: your microservice code (or src/index.js) imports models using the package specifier models/xxx. Node tries to resolve a package named models (in node_modules/models). If that package is not a proper ESM package with the right subpaths, Node throws ERR_MODULE_NOT_FOUND or ERR_PACKAGE_PATH_NOT_EXPORTED. 

 
 

What went wrong at runtime (root causes seen in your logs) 

From the logs you posted, these are the main errors and their meaning: 

ERR_PACKAGE_PATH_NOT_EXPORTED 

Example message: Package subpath './Coin.js' is not defined by "exports" in /app/node_modules/models/package.json. 

Cause: node_modules/models/package.json included "exports" that did not allow subpath imports like models/Coin.js. Node ESM package export rules block subpath imports unless they are explicitly exposed in "exports" or ./* is allowed. You tried multiple variants of package.json (with/without exports, with ./*) while testing. 

ERR_MODULE_NOT_FOUND for packages such as mongoose-delete / mongoose-hidden 

Cause: those node modules were not installed in the container. You installed them with npm install --no-audit --no-fund mongoose-delete mongoose-hidden which fixed many of the plugin import errors. 

Cannot find module '/app/src/models/Spot/Coin.js' or similar 

Cause: some model files in the monolith used absolute/monolithic import paths that do not exist in the microservice layout (e.g., import ... from 'src/models/Spot/Coin.js' or references to /app/src/models/Spot/Coin.js that are either missing or mismatched). You have to ensure relative imports are correct or create valid package proxies. 

Proxy files with invalid JS (Unexpected token '.' / missing quotes) 

Cause: several auto-generated proxy files (in node_modules/models or the package index.js) had invalid syntax like export * from ../../src/models/Coin.js; (missing quotes). Node tries to parse them as ESM and fails. 

mongoose.models -> [] initially, later some models registered 

Observation: After some fixes, the service printed mongoose.models registered: [ 'AdminFeeTransaction', 'Wallet', 'Transaction', 'WalletLog', 'WalletTransfer' ]. That indicates the microservice was able to import a subset of model files and register them; other models still failed import and thus were not registered. 

 
 

Current status (from your last logs) 

MongoDB connection is healthy. 

The app is listening on 3001. 

Some models registered (Wallet, Transaction, WalletLog, WalletTransfer, AdminFeeTransaction). 

Several model imports still fail due to: 

unresolved models/... package resolution (missing proxy files or syntax in them), 

missing plugin packages (you installed some), 

imports in the model files that rely on monolith paths (e.g., src/...) that need to be adjusted or proxied. 

 
 

 

3.2 What each Mongoose Model does in your microservice 

1. User.js 

Defines user identities inside wallet DB. 
Many models reference User via: 

user: { type: Types.ObjectId, ref: "User" } 
 

2. Coin.js 

Most important model after Wallet. 

Defines coins/tokens in your exchange ecosystem. 

Triggers the post-save hook that auto-generates Wallets for users. 

Stores metadata such as: 

supply 

category 

withdraw/deposit status 

network associations 

spot trading settings 

3. Wallet.js 

Holds each user’s balance per coin. 

Mongoose logic includes: 

Hooks for tracking changes 

Auto-creating WalletLog entries 

A static method findOneOrCreate() 

balance & holdBalance mechanics 

4. WalletLog.js / WalletTransfer.js / Walletrevertlog.js 

Audit + transaction logging layers. 
Every balance change results in a log entry. 

Mongoose ensures atomic logging of every update. 

5. Spot Models (Order.js, Trade.js, Pair.js) 

Handle spot trading operations (if enabled). 
Mongoose schemas define each trading event, reference coins, and store order books. 

6. P2p Models 

Track P2P wallet behavior and orders. 

 
 

4. How the system flows — Mongoose in action 

Example: Adding a new coin 

Admin creates a new Coin document → saved in DB. 

post("save") hook fires. 

The hook finds all Users. 

For each User → creates Wallet document with balance = 0. 

All of this is powered by Mongoose. 

 
 

 

5.1 Transaction Safety 

Balances require caution. 
Mongoose allows: 

atomic updates, 

transactions via Mongo session API, 

middleware to prevent inconsistent data. 

 

5.2 Strong Data Modeling 

Assures correct structure in: 

wallet logs 

transfer logs 

P2P orders 

spot trading pairs 

admin fee models 

 

5.3 Shared Logic via Plugins 

Instead of manually rewriting pagination/logging logic, you attach plugins. 

5.4 Easy Debugging     

Mongoose includes query logging, error stacks, and strict schema validation. 

 
 

6. Summary 

Mongoose is: 

The backbone of your wallet microservice. 

Responsible for schema definition, lifecycle hooks, relationships, and data validation. 

Heavily used across Wallet, Coin, User, Trade, P2p, and audit models. 

Ensures consistent database behavior in a microservice designed for financial operations. 

Your microservice cannot function without Mongoose because all core layers (wallets, coins, logs, orders) rely on Mongoose models. 

 

End-to-End Flow Startup src/index.js loads environment variables, scans src/models, and dynamically imports every model.  

 

A postinstall script (scripts/link-models.js) exposes src/models as a bare module named models, so legacy code like import("models/Coin.js") continues to work.  

 

After models populate mongoose.models, Express mounts /health/* plus the wallet routes, connects to MongoDB (MONGODB_URI, default mongodb://mongo:27017/wallet_service), and listens on PORT (default 3001).  

 

Models & Data Layer Each schema lives in src/models. Important ones: Coin, Wallet, WalletLog, WalletTransfer, Spot/* (Order, Pair, Trade, Ticker), plus supporting collections like Network, Transaction, Address, User. Plugins such as mongoose-delete and mongoose-hidden provide soft deletes and field masking; a lightweight paginate helper adds .paginate() to schemas that use it.  

 

When new users or coins are created, hooks ensure user wallets exist and admin wallets log changes.  

 

MQTT hooks are stubbed in but can publish depth/ticker updates through src/services/mqtt.service.js (which uses aedes). Routing & Business Logic src/routes/walletRoutes.js exposes the wallet APIs: GET /wallets/ simple sanity response. GET /wallets/id/:id fetches a wallet by _id. GET /wallets/user/:userId[?coinId=…] lists all wallets for a user or filters by coin.  

 

POST /wallets/transfer validates payload (coinId, userId, from, to, amount) then calls WalletService.transferFunds. src/services/wallet.service.js (not heavily modified) performs the actual balance adjustment logic, using mongoose models introduced above. Deployment Docker stack (docker-compose.yml, Dockerfile): wallet service builds from Node 20, installs dependencies (npm ci --production), copies source, reruns the model-link script, and runs node src/index.js.  

 

mongo service provides the database. Running docker compose up brings up Mongo and the API; health endpoints confirm readiness (/health/ready) and liveness (/health/live). The wallet routes are reachable via the published host port 3001. Verification Bare imports tested via docker compose exec wallet node -e 'import("models/Coin.js")' etc. Router sanity check: curl http://localhost:3001/wallets/. Health probes: curl http://localhost:3001/health/ready and /health/live. In short: Docker boots Mongo + Express. On startup the app registers every model, mounts wallet routes, connects to Mongo, and listens for HTTP. Clients interact only through the /wallets endpoints, which operate entirely on the Mongoose models that were migrated from the monolith. 

Command for mongo terminal: 

 
cd /home/vaibhav/projects/wallet-service 

docker compose exec mongo mongosh 

 

What is Aeded Mqtt(Broker) doing : 
1. What MQTT Hooks Do in This Architecture 

Even though your wallet microservice currently does not actively publish live trading or ticker updates, the MQTT hooks were preserved from the monolithic architecture. 

Purpose of MQTT hooks 

MQTT hooks provide a mechanism to publish real-time events to other microservices or front-end clients. 
They sit inside: 

src/services/mqtt.service.js 

 
 
and are used (or can be used) for: 

1. Publishing real-time Spot updates 

For example: 

live order-book depth (bids/asks) 

ticker updates (last price, volume, high/low) 

trade executions 

These typically come from: 

 
Spot/Order.js 

Spot/Trade.js 

Spot/Pair.js 

When an order is placed, matched, or canceled, the hook can broadcast: 
 
mqtt.publish("spot/depth/BTCUSDT", depthData) 

mqtt.publish("spot/ticker/BTCUSDT", tickerData) 

 
 
So the WebSocket layer or UI receives real-time information. 

2. Microservices event communication 

MQTT is often used internally for: 

notifying other services about balance changes 

informing matching engine about new orders 

pushing withdrawal events/failures to admin dashboards 

syncing P2P updates 

3. Decoupled event bus 

MQTT makes the architecture loosely coupled: 

Wallet service does not need to know who consumes its events. 

Any service can subscribe to topics without modifying wallet service code. 

4. Aedes-powered broker 

Your service uses Aedes, an embedded MQTT broker: 

src/services/mqtt.service.js 

 
Aedes allows: 

internal broker inside same Node process 

or external broker mode 

This was part of the monolith’s real-time system. 

Summary: MQTT hooks 

Function 

Description 

Live price/ticker updates 

Broadcast Spot ticker data in real-time 

Order book updates 

Notify clients of depth changes 

Trade execution events 

Send trade confirmations 

Inter-service communication 

Microservices subscribe to wallet/spot/p2p events 

Low latency 

MQTT is extremely lightweight—perfect for trading updates 

 

2. What paginateService Does: 

paginateService is a custom helper located at: 

Src/services/paginate.service.js 

 

and added to many models through: 
 
and added to many models through: 
schema.plugin(paginateService) 

 

Purpose of paginateService plugin 

It adds a method called .paginate() to any model that uses it. 

Why is pagination needed? 

When your database grows: 

thousands of Transactions 

thousands of WalletLogs 

hundreds of Orders 

many users or coins 

Loading everything with .find() becomes slow and expensive. 

What paginateService provides 

A typical pagination plugin adds: 

1. Query Pagination 

Provides: 

Model.paginate( 

   { user: userId },  

   { page: 2, limit: 20, sort: { createdAt: -1 } } 

) 

Returns a structured result: 

 

{ 

  "docs": [ ...items... ], 

  "totalDocs": 3421, 

  "limit": 20, 

  "page": 2, 

  "totalPages": 172, 

  "hasNextPage": true, 

  "nextPage": 3 

} 

2. Default sorting 

Most transaction or log data is sorted by createdAt DESC. 

3. Skip + limit abstraction 

Internally: 

skip = (page - 1) * limit 

Model.find().skip(skip).limit(limit) 

 

4. Consistency across all models 

Every model behaves the same way for data listing. 

Summary: paginateService 

Feature 

Description 

Adds .paginate() 

Unified pagination API across models 

Better performance 

Avoids loading whole collections 

Supports filtering/sorting 

Useful for logs, transactions, orders 

Improves API UX 

Pagination metadata for UIs 

 
 

Final Summary 

Component 

Purpose 

MQTT Hooks 

Real-time event broadcasting (spot ticker, depth, trades), inter-service messages, low-latency pub/sub using an embedded Aedes broker. 

paginateService 

Adds efficient DB pagination for large collections (logs, transactions, orders), providing .paginate() for consistent listing APIs. 

 

 

 
