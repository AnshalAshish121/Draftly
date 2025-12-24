// // src/middleware/session.js

// // Very simple MVP session middleware.
// // For now, it just attaches a fixed googleId/email for a single user.
// // Later you will replace this with real auth (JWT, OAuth callback storing user info, etc.).

// function attachUserSession(req, res, next) {
//   // In a real app, these would come from a decoded token or session store.
//   // For MVP single user, keep this in sync with the email used during OAuth.
//   req.user = {
//     // Treat email as googleId for now; gmail.service.js will use this.
//     googleId: 'anshalmishra44@gmail.com',
//     email: 'anshalmishra44@gmail.com',
//   };
//   next();
// }

// module.exports = attachUserSession;



// src/middleware/session.js

// This file will now just be a small helper to read from req.session.
// The actual session store is configured in index.js.

function attachUserFromSession(req, res, next) {
  if (req.session && req.session.user) {
    // Make user info convenient for downstream handlers
    req.user = {
      id: req.session.user.id,           // UUID from users table
      googleId: req.session.user.googleId,
      email: req.session.user.email,
    };
  } else {
    req.user = null;
  }
  next();
}

module.exports = attachUserFromSession;
