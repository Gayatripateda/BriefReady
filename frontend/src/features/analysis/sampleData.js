export const sampleRequest = `We are building LearnSphere, an online learning platform for students and independent instructors. We want to launch an initial web platform within four months, but the exact launch date and total budget have not been approved.

The platform should support approximately 2,000 students and 100 instructors initially, with room to grow. Students should be able to register, manage their profiles, browse and search courses, enrol in courses, watch video lessons, download learning materials, and track their progress.

Instructors should be able to create and manage courses, upload video lessons and downloadable resources, organize content into modules, create quizzes and assignments, review student submissions, and respond to student questions. We need to decide whether instructors can publish courses immediately or whether administrators must approve them first.

Courses may be free or paid. We are considering individual course purchases and monthly subscriptions, but the pricing model is not finalized. Students should be able to view their enrolments and payment history. We also need to support refund requests, but refund eligibility, approval rules, subscription cancellation, and the payment provider are undecided.

There should be separate dashboards for students, instructors, and administrators. Administrators should manage users, courses, instructor approvals, reports, and platform content. Role-based permissions are important, and instructors must not access private information belonging to other instructors or students.

Students should be able to ask questions about lessons and communicate with instructors. We want email notifications for enrolments, assignment updates, and important announcements. SMS and push notifications may be considered later, but they are not required for the first release.

The website must work well on desktop, tablets, and mobile browsers. We may develop dedicated Android and iOS applications in the future, but those are not confirmed for the initial release. The interface should be simple, accessible, and easy for students with different levels of technical experience.

We need secure authentication, protected course content, appropriate access controls, and secure payment processing through an established provider. Personal information should be handled responsibly. We also need backups, error monitoring, and a way to manage the platform reliably as usage grows.

We currently have some course materials and a basic brand identity, but the final logo, visual design, and website content are still being prepared. We have not selected hosting, video storage or streaming services, payment provider, email service, or analytics tools.

The initial release should prioritize course discovery, enrolment, video learning, instructor course management, assignments, and essential administration. Advanced analytics, certificates, live classes, discussion communities, mobile applications, and SMS or push notifications may be considered for later phases.

Before development begins, we need a realistic scope, implementation plan, estimated costs, and a clear list of decisions that require our approval. Please identify dependencies and risks rather than assuming that undecided features are confirmed requirements.`;

export function isExampleRequest(requestText) {
  return requestText === sampleRequest;
}

export const initialBrief = {
  projectName: "LearnSphere online learning platform",
  client: "LearnSphere",
  objective:
    "Build an online learning platform connecting students, instructors, and administrators through course discovery, learning, assessment, and course management.",
  audience:
    "Students, independent instructors, and platform administrators. Initial planning assumption: 2,000 students and 100 instructors.",
  scope:
    "Responsive learning platform with course discovery, enrolment, video lessons, downloadable resources, quizzes, assignments, instructor tools, role-based dashboards, and essential administration.",
  experience:
    "Simple, accessible, responsive experience for students and instructors across desktop, tablet, and mobile browsers.",
  timeline:
    "Target initial release within four months; exact launch date and delivery milestones require confirmation.",
  openItems:
    "Confirm budget, launch date, payment provider, pricing and subscription rules, refund policy, instructor approval workflow, hosting, video delivery, email service, analytics, and final brand assets.",
};

export const initialDeliverables = [
  { id: "course-discovery", text: "Course browsing and search experience", checked: false },
  { id: "student-learning", text: "Student enrolment and learning experience", checked: false },
  { id: "instructor-tools", text: "Instructor course and assessment management", checked: false },
  { id: "role-dashboards", text: "Student, instructor, and admin dashboards", checked: false },
  { id: "payments", text: "Course payments and subscription workflow", checked: false },
  { id: "security", text: "Authentication and role-based access controls", checked: false },
  { id: "notifications", text: "Essential email notifications", checked: false },
  { id: "launch-handoff", text: "Deployment, monitoring, and launch handoff", checked: false },
];

export const initialQuestions = [
  {
    id: "budget",
    question: "What is the approved development budget, and does it include ongoing hosting and service costs?",
    context: "Budget affects architecture, integrations, hosting, and which features can fit into the first release.",
    answer: "",
    priority: "High",
    priorityExplanation: "Budget constraints affect scope, implementation choices, and delivery feasibility.",
    impactAreas: ["cost", "scope", "implementation"],
    resolved: false,
  },
  {
    id: "launch-date",
    question: "What is the exact target launch date, and are there any fixed milestones within the four-month target?",
    context: "The delivery schedule needs confirmed dates before the first-release scope can be committed.",
    answer: "",
    priority: "High",
    priorityExplanation: "The launch date determines delivery commitments and release prioritization.",
    impactAreas: ["timeline", "scope"],
    resolved: false,
  },
  {
    id: "payment-model",
    question: "Which payment provider and pricing model should the first release support?",
    context: "Please clarify individual purchases, subscriptions, supported currencies, and refund rules.",
    answer: "",
    priority: "High",
    priorityExplanation: "Payment decisions affect integration, transaction costs, subscriptions, and refund workflows.",
    impactAreas: ["cost", "scope", "implementation"],
    resolved: false,
  },
  {
    id: "instructor-approval",
    question: "Can instructors publish courses directly, or must administrators approve courses before publication?",
    context: "This determines the permissions and review workflow for course publishing.",
    answer: "",
    priority: "Medium",
    priorityExplanation: "The approval process affects instructor and administrator workflows.",
    impactAreas: ["scope", "implementation"],
    resolved: false,
  },
  {
    id: "video-delivery",
    question: "Have you selected a video hosting or streaming service, or should this be included in technical planning?",
    context: "Video delivery affects storage, bandwidth, recurring costs, and protected course access.",
    answer: "",
    priority: "Medium",
    priorityExplanation: "The video delivery approach affects infrastructure and operating costs.",
    impactAreas: ["cost", "implementation"],
    resolved: false,
  },
  {
    id: "brand-assets",
    question: "When will the final logo, visual identity, and course content be available?",
    context: "These assets are needed to finalize the interface and prepare realistic course pages.",
    answer: "",
    priority: "Low",
    priorityExplanation: "Brand assets support design completion but do not determine the core platform architecture.",
    impactAreas: ["timeline", "implementation"],
    resolved: false,
  },
];
