const User = require("../models/User");

/**
 * Auth-free workspace resolver for Hisabify.
 * No login or signup is required — ensures a default primary profile exists
 * so all expense, group, and settlement flows work immediately.
 */
async function ensurePrimaryUser() {
  let primary = await User.findOne({ isPrimary: true });
  if (!primary) {
    primary = await User.findOne().sort({ createdAt: 1 });
    if (primary) {
      primary.isPrimary = true;
      await primary.save();
    } else {
      primary = await User.create({
        name: "You",
        color: "#6D28D9",
        isPrimary: true,
        defaultCurrency: "INR",
      });
    }
  }
  return primary;
}

async function resolveWorkspaceUser(req, res, next) {
  try {
    const primary = await ensurePrimaryUser();
    req.userId = primary._id.toString();
    req.user = primary;
    next();
  } catch (err) {
    next(err);
  }
}

resolveWorkspaceUser.ensurePrimaryUser = ensurePrimaryUser;
module.exports = resolveWorkspaceUser;
