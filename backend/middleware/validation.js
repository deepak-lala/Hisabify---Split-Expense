const { z } = require("zod");

const validateBody = (schema) => (req, res, next) => {
  try {
    req.body = schema.parse(req.body);
    next();
  } catch (err) {
    if (err instanceof z.ZodError) {
      const issues = err.issues || err.errors || [];
      return res.status(400).json({
        message: issues[0]?.message || "Validation Error",
        errors: issues.map((e) => ({ field: e.path.join("."), message: e.message })),
      });
    }
    next(err);
  }
};

const CATEGORIES = [
  "Food",
  "Travel",
  "Shopping",
  "Rent",
  "Groceries",
  "Entertainment",
  "Others",
  "Transport",
  "Housing",
  "General",
];

const numberField = (msg) =>
  z.preprocess(
    (v) => (typeof v === "string" && v.trim() !== "" ? Number(v) : v),
    z.number({ invalid_type_error: msg }).positive(msg)
  );

const expenseSchema = z.object({
  description: z.string().trim().min(1, "Description is required"),
  amount: numberField("Amount must be greater than 0"),
  paidBy: z.string().min(1, "Please select who paid"),
  category: z.enum(CATEGORIES).optional().default("Others"),
  date: z.string().optional(),
  notes: z.string().optional().default(""),
  splitType: z.enum(["EQUAL", "EXACT", "PERCENTAGE", "SHARES"]).optional().default("EQUAL"),
  splitAmong: z.array(z.string()).optional(),
  splitDetails: z
    .array(
      z.object({
        user: z.string(),
        amount: z.number().optional(),
        percentage: z.number().optional(),
        shares: z.number().optional(),
      })
    )
    .optional(),
  isDemo: z.boolean().optional(),
});

const settlementSchema = z.object({
  from: z.string().min(1, "Payer is required"),
  to: z.string().min(1, "Recipient is required"),
  amount: numberField("Amount must be positive"),
  date: z.string().optional(),
  method: z.enum(["UPI", "Cash", "Bank Transfer", "Card", "Other"]).optional().default("UPI"),
  note: z.string().optional().default(""),
  isDemo: z.boolean().optional(),
});

const groupSchema = z.object({
  name: z.string().trim().min(1, "Group name is required"),
  description: z.string().optional().default(""),
  icon: z.string().optional().default("users"),
  currency: z.enum(["INR", "USD", "EUR", "GBP"]).optional().default("INR"),
  memberIds: z.array(z.string()).optional(),
  newMembers: z.array(z.string()).optional(),
  isDemo: z.boolean().optional(),
});

module.exports = {
  validateBody,
  expenseSchema,
  settlementSchema,
  groupSchema,
};
