/* The menus for each side. Change a label or add a page here and the top bar, side menu and phone dock follow. */
export type NavItem = { href: string; label: string; icon: string; count?: "turn" | "offers"; match?: string[] };

export const NAV = {
  organizer: {
    home: "/dashboard",
    find: { href: "/find", label: "Find sponsors", search: "What do you need?" },
    groups: [
      [
        { href: "/dashboard", label: "Dashboard", icon: "dashboard" },
        { href: "/events", label: "My events", icon: "calendar", match: ["/events"] },
        { href: "/requests", label: "Requests", icon: "inbox", match: ["/requests", "/ask", "/invite"] },
        { href: "/offers", label: "Offers", icon: "swap", count: "offers" },
        { href: "/agreed", label: "Agreed and reports", icon: "check-square" },
      ],
      [
        { href: "/profile", label: "Profile", icon: "user" },
        { href: "/credits", label: "Credits", icon: "card" },
      ],
    ] as NavItem[][],
  },
  sponsor: {
    home: "/dashboard",
    find: { href: "/find-events", label: "Find events", search: "Search events" },
    groups: [
      [
        { href: "/dashboard", label: "Dashboard", icon: "dashboard" },
        { href: "/inbox", label: "Requests", icon: "inbox", count: "turn", match: ["/inbox"] },
        { href: "/offers", label: "Offers", icon: "swap", count: "offers" },
        { href: "/deals", label: "Agreed and reports", icon: "check-square" },
      ],
      [
        { href: "/my-listing", label: "My listing", icon: "store" },
        { href: "/company", label: "Company and team", icon: "building" },
        { href: "/plan", label: "Plan and billing", icon: "card" },
      ],
    ] as NavItem[][],
  },
};

export const VISITOR_LINKS = [
  { href: "/#how", label: "How it works" },
  { href: "/find", label: "Find sponsors" },
  { href: "/find-events", label: "Find events" },
  { href: "/pricing", label: "Pricing" },
];

export const isOn = (path: string, item: NavItem) => path === item.href || (item.match || []).some((m) => path === m || path.startsWith(m + "/"));
