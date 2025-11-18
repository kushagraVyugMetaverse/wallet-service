/**
 * paginate.service.js - minimal paginate plugin
 * Provides a static paginate(query, options) that returns docs + meta.
 */
export default function paginatePlugin(schema) {
  schema.statics.paginate = async function (query = {}, options = {}) {
    const page = Number(options.page || 1);
    const limit = Number(options.limit || 20);
    const skip = (page - 1) * limit;
    const [docs, total] = await Promise.all([
      this.find(query).skip(skip).limit(limit).lean().exec(),
      this.countDocuments(query).exec()
    ]);
    return {
      docs,
      total,
      page,
      pageCount: Math.ceil(total / limit) || 0,
      limit
    };
  };
}
