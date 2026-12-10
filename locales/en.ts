// English strings. Keys are shared with locales/ar.ts (type-checked there).
const en = {
  "lang.toggleLabel": "Switch language",

  // header / nav
  "nav.home": "Home",
  "nav.products": "Products",
  "nav.about": "About",
  "nav.contact": "Contact",
  "nav.cantFind": "Can't find it?",
  "nav.signIn": "Sign In",
  "nav.signOut": "Sign Out",
  "nav.dashboard": "Dashboard",
  "nav.myOrders": "My Orders",
  "nav.myRequests": "My requests",
  "nav.myAccount": "My Account",
  "nav.toggleMenu": "Toggle menu",
  "nav.orderingFor": "Ordering for",
};

export default en;
export type Messages = typeof en;
export type MessageKey = keyof Messages;
