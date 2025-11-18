/**
 * method.mongoose.js - minimal plugin used by models in the monolith.
 * - Adds findOneOrCreate static if not present.
 * - Safe no-op for other methods.
 */
export default function (schema) {
  // add findOneOrCreate if missing
  if (!schema.statics.findOneOrCreate) {
    schema.statics.findOneOrCreate = async function (query = {}, defaults = {}) {
      const doc = await this.findOne(query).exec();
      if (doc) return doc;
      return this.create(Object.assign({}, query, defaults));
    };
  }

  // placeholder: provide a safe "apply" for other expected behaviours
  // (monolith might expect other helpers; add them here as needed)
}
