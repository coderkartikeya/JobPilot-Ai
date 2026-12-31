import type { ResumeContent } from "@/lib/validation/resume";

export const resumeFixture = (overrides: Partial<ResumeContent> = {}): ResumeContent => ({
  contact: { name: "Asha Rao", email: "asha@example.test", phone: "+91 98765 43210", location: "Bengaluru, India", links: ["github.com/asha-example"] },
  headline: "Frontend Developer",
  summary: "Frontend developer who builds web apps with React and TypeScript for payment products.",
  experience: [
    {
      title: "Frontend Developer", company: "Acme Pay", location: "Bengaluru, India", start: "Jan 2022", end: "Present",
      bullets: [
        "Wrote internal documentation for the design system.",
        "Built checkout screens in React and TypeScript used by 40 merchants, working closely with the payments team on error states and retries.",
        "Moved the build to Docker and cut release time by 30%.",
      ],
    },
    { title: "Web Intern", company: "Blue Labs", location: "Pune, India", start: "Jun 2021", end: "Dec 2021", bullets: ["Fixed bugs in a Node.js admin panel."] },
  ],
  projects: [
    { name: "Trail Map", tech: ["Python", "PostgreSQL"], link: "github.com/asha-example/trail-map", bullets: ["Stores hiking routes and serves them through an API."] },
    { name: "Budget Board", tech: ["React", "GraphQL"], link: "", bullets: ["Shows monthly spending in charts."] },
  ],
  education: [{ degree: "B.E. Computer Science", institution: "Example University", start: "2017", end: "2021", details: ["CGPA 8.4"] }],
  skills: ["JavaScript", "TypeScript", "React", "Node.js", "Docker"],
  certifications: ["AWS Certified Cloud Practitioner"],
  achievements: ["Won the college coding contest in 2020."],
  other: [{ title: "Languages", items: ["English, Hindi, Kannada"] }],
  ...overrides,
});
