export const sampleRequest = `We run a neighborhood yoga studio and need a new website before the summer. People should be able to see our class schedule and book a spot online. It needs to work well on phones and look calm and welcoming. We have beginner, flow, and restorative classes, plus a few workshops each month. It would be great if regulars could buy class packs online. We already have a logo and some photos, but our current site is hard to update.`;

export function isExampleRequest(requestText) {
  return requestText === sampleRequest;
}

export const initialBrief = {
  projectName: "Lumen Yoga Studio website",
  client: "Lumen Yoga Studio",
  objective:
    "Create a welcoming, easy-to-manage website where local customers can explore classes and book a place online.",
  audience: "Current studio members and people new to yoga in the local community.",
  scope:
    "Responsive studio website, class and workshop schedule, online booking flow, and an easy way for staff to update content.",
  experience:
    "Calm, welcoming visual design that reflects the studio's existing logo and photography.",
  timeline: "Target launch before summer (exact date to be confirmed).",
  openItems:
    "Confirm payment provider, class-pack rules, member accounts, schedule management, domain, and hosting.",
};

export const initialDeliverables = [
  { id: "responsive-site", text: "Responsive studio website", checked: true },
  { id: "class-schedule", text: "Class and workshop schedule", checked: false },
  { id: "booking-flow", text: "Online class booking flow", checked: false },
  { id: "class-packs", text: "Class-pack purchase experience", checked: false },
  { id: "content-editing", text: "Staff-friendly content editing", checked: false },
  { id: "launch-handoff", text: "Launch checklist and handoff", checked: false },
];

export const initialQuestions = [
  {
    id: "launch-date",
    question: "What date are you aiming to launch, and are there any key summer events?",
    context: "This will help us agree on a realistic timeline and prioritize the first release.",
    answer: "",
    priority: "High",
    priorityExplanation:
      "The launch date sets delivery commitments and affects first-release scope.",
    impactAreas: ["timeline", "scope"],
    resolved: false,
  },
  {
    id: "booking-details",
    question: "What information should customers provide when booking a class?",
    context: "For example, name and email only, or should customers create an account?",
    answer: "",
    priority: "High",
    priorityExplanation:
      "Booking details determine the booking flow and whether account features are needed.",
    impactAreas: ["scope", "implementation"],
    resolved: false,
  },
  {
    id: "payments",
    question: "Which payment provider would you like to use for class packs?",
    context: "Please also let us know the currency and whether packs have expiry dates.",
    answer: "",
    priority: "High",
    priorityExplanation:
      "Class-pack payments affect provider integration and transaction costs.",
    impactAreas: ["cost", "implementation"],
    resolved: false,
  },
  {
    id: "schedule-updates",
    question: "Who will manage class times, workshops, and cancellations on the website?",
    context: "We can tailor the editing experience to the people who will use it day to day.",
    answer: "",
    priority: "Medium",
    priorityExplanation:
      "Schedule ownership affects the content-management workflow.",
    impactAreas: ["implementation"],
    resolved: false,
  },
  {
    id: "brand-assets",
    question: "Can you share your logo files, photography, and current domain details?",
    context: "This helps us prepare the visual design and plan the website launch.",
    answer: "",
    priority: "Low",
    priorityExplanation:
      "Brand and domain details support setup but do not determine core scope.",
    impactAreas: ["implementation"],
    resolved: false,
  },
];
