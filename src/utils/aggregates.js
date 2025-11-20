export const depthAggregate = [
  {
    $group: {
      _id: "$price",
      price: { $first: "$price" },
      available: { $sum: "$available" },
    },
  },
  {
    $project: {
      _id: 0,
      price: 1,
      available: 1,
    },
  },
  {
    $sort: { price: 1 },
  },
];


