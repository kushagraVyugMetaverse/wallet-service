import { sign, verify } from "jsonwebtoken";
import { ObjectId } from "mongodb";
import Admin from "src/models/Admin";
import Device from "src/models/Device";
import User from "src/models/User";
import Section from "src/models/Sections";
import Loginactivities from "src/models/LoginActivities";

const SECRET = "thisissecretkey";

export const generateToken = (payload) => {
  return sign(payload, SECRET);
};

// export const generateToken = (payload) => {
//   return sign(payload, process.env.SECRET, { expiresIn: '8h' });  //4m 
// };

export const decodeToken = (token, cb) => verify(token, SECRET, cb);

export const Authenticated = async (req, res, next) => {
  let token = req.headers.Authorization || req.headers.authorization;

  let deviceId = req.headers['device-uiid'];
  let deviceType = req.headers['device-type'];
  if (deviceType && deviceType !== 3 && !deviceId) {
    return res.status(400).json({
      message: "deviceId is required.."
    })
  }
  if (!token || !String(token).startsWith("Bearer")) {
    return res.unauth();
  }
  token = token.split(" ")[1];

  try {
    const decoded = await verify(token, SECRET);
    if (!decoded) return res.unauth("JWT error");
    if (decoded && decoded.id && decoded.id.role && decoded.id.role == "admin") {
      req.userDetails = decoded.id;
      next();
      return;
    }
    const userDetails = await User.findById({ _id: decoded.id });
    if (!userDetails) {
      return res.status(400).json({
        message: "Malformed jwt token"
      });
    };
    if (!userDetails.active) {
      return res.status(401).json({
        message: "User account is blocked. Please contact support."
      });
    }
    if (deviceId) {
      const loginActivities = await Loginactivities.findOne({ uuid: deviceId }).sort({ createdAt: -1 });
      if (!loginActivities || loginActivities.loginStatus == 1) {
        return res.status(451).json({
          message: "Logged out! Already signed in to another device."
        })
      }
    }
    const device = await Device.findById(decoded.deviceId).populate(["user"]);
    if (!device) return res.unauth("Device not recognized. please relogin");

    const user = device.user;

    req.user = user;
    req.userDetails = userDetails;
    next();
  } catch (error) {
    res.unauth(error.message);
  }
};

export const PassAuthenticated = (req, res, next) => {
  let token = req.headers.Authorization || req.headers.authorization;
  if (!token || !String(token).startsWith("Bearer")) {
    return res.unauth();
  }
  token = token.split(" ")[1];
  /**get decode */
  verify(token, SECRET, (error, decoded) => {
    if (error || !decoded) return res.unauth(error.message);
    /** get user and set req.user */
    User.findById(decoded.id, (err, user) => {
      if (err) return res.unauth(err.message);
      if (!user) return res.unauth();
      req.user = user;
      next();
    });
  });
};

export async function isAuthOrNot(req, res, next) {
  try {
    let token = req.headers.Authorization || req.headers.authorization;
    if (!token || !String(token).startsWith("Bearer")) {
      return next();
    }
    token = token.split(" ")[1];
    const decoded = await verify(token, SECRET);
    if (!decoded) return next();
    const device = await Device.findById(decoded.deviceId).populate(["user"]);
    if (device && device.user) req.user = device.user;
    next();
  } catch (error) {
    next();
  }
}

export const isAdmin = (val) => {
  return async (req, res, next) => {
    try {
      let token = req.headers.Authorization || req.headers.authorization;
      if (!token || !String(token).startsWith("Bearer")) {
        return res.unauth();
      }

      token = token.split(" ")[1];

      const decoded = verify(token, SECRET);
      const admin = await Admin.findById(decoded.id);
      if (!admin) return res.unauth("jwt malformed");
      if (!admin.active) return res.unauth("admin not active!");

      if (admin.role == "admin") {
        req.admin = admin;
        next();
      }

      if (val == "auth-me") {
        req.admin = admin;
        next();
        return;
      }
      if (admin.role !== "admin" && val == "admin") {
        return res.unauth("spam activity");
      }
      if (admin.role == "sub-admin") {
        console.log("if sub admin ............");
        console.log("val is ", val);
        const section = await Section.findOne({ name: val })
        console.log("section is ", section);
        let allowedSections = admin.sections;
        const isAllowed = allowedSections.some((item) => ObjectId(item).equals(section._id));
        console.log("isAllowed is ", isAllowed);
        
        //if use res.unauth then when user goes to any section which is not allow then it log out it 
        // if (!isAllowed) {
        //   return res.unauth("You are not allowed to perform this action");
        // }

        if (!isAllowed) {
          return res.status(403).json({
            success: false,
            message: "You are not allowed to perform this action",
          });
        }
        req.admin = admin;
        next();

      }

    } catch (error) {
      return res.unauth();
    }
  };
}

export const isAdminKey = () => {
  return async (req, res, next) => {
    try {
      let token = req.headers.Authorization || req.headers.authorization;
      if (!token || !String(token).startsWith("Bearer")) {
        return res.unauth();
      }

      token = token.split(" ")[1];

      const decoded = verify(token, SECRET);
      const admin = await Admin.findById(decoded.id);
      console.log("admin ", admin);
      if (!admin) return res.unauth("jwt malformed");
      if (!admin.active) return res.unauth("admin not active!");

      if (admin.role == "admin" && admin.email == "ubaidchand@gmail.com") {
        // if (admin.role == "admin" && admin.email == "shikha@coincred.org") {
        req.admin = admin;
        next();
      }
      else {
        return res.unauth("Unauthorized");
      }

    } catch (error) {
      return res.unauth();
    }
  };
}



export const getAuthUser = (authToken) => {
  return new Promise((resolve, reject) => {
    verify(authToken, SECRET, (error, decoded) => {
      if (error) return reject(error);
      if (!decoded) return reject(new Error("authToken not exists"));
      User.findById(decoded.id, (err, user) => {
        if (err) return reject(err);
        if (!user) return reject(new Error("unauthorized"));
        resolve(user);
      });
    });
  });
};

export const onAuthorizePublish = (client, packet, cb) => {
  if (client?.id === "orderbook-service-12345678") return cb();

  if (packet.topic === "new-message") {
    const { authToken } = JSON.parse(packet.payload);
    verify(authToken, SECRET, (error, decoded) => {
      if (error) return cb(error);
      if (!decoded) return cb(new Error("authToken not exists"));
      User.findById(decoded.id, (err, user) => {
        if (err) return cb(err);
        if (!user) return cb(new Error("unauthorized"));
        cb();
      });
    });
  }
};
