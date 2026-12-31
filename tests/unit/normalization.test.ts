import { describe, expect, it } from "vitest";
import { ADAPTERS } from "@/services/jobs/adapters";
import { prepareJobs } from "@/services/jobs/ingestion/sync-source";
import { parseEmploymentType, parseExperience, parseSalary } from "@/services/jobs/normalization/details";
import { countryCode, parseCountry, parseWorkMode } from "@/services/jobs/normalization/location";
import { dedupeKey } from "@/services/jobs/normalization/normalize";
import { buildSkillMatchers, extractSkills } from "@/services/jobs/normalization/skills";
import { htmlToText, splitSections } from "@/services/jobs/normalization/text";

const matchers = buildSkillMatchers([
  { name: "Go", aliases: ["golang"] }, { name: "C", aliases: [] }, { name: "C++", aliases: ["cpp"] }, { name: "R", aliases: [] },
  { name: "React", aliases: ["react.js"] }, { name: "React Native", aliases: [] }, { name: "Node.js", aliases: ["node", "nodejs"] },
  { name: "Next.js", aliases: ["next", "nextjs"] }, { name: "Excel", aliases: [] }, { name: "Java", aliases: [] },
  { name: "JavaScript", aliases: ["js"] }, { name: ".NET", aliases: [] }, { name: "Kubernetes", aliases: ["k8s"] },
]);
const skills = (text: string, title = "Engineer") => extractSkills(title, splitSections(text), matchers);

describe("skills", () => {
  it.each([
    ["Experience with Go, Java, or C++", ["C++", "Go", "Java"]],
    ["We use Golang and k8s.", ["Go", "Kubernetes"]],
    ["Languages: C/C++, R and Node", ["C", "C++", "Node.js", "R"]],
    ["Built with React.js and Node.js.", ["Node.js", "React"]],
    ["Knowledge of .NET", [".NET"]],
    ["You will own our go to market. Go above and beyond.", []],
    ["You excel in ambiguity. Excel in a fast team.", []],
    ["We react quickly; your next step in R&D at a Series C company", []],
    ["JavaScript only", ["JavaScript"]],
  ])("%s", (text, expected) => expect(skills(text).required).toEqual(expected));

  it("separates required from preferred, and ignores closing text", () => {
    const text = "Requirements\n• Java\n• Kubernetes is a plus\nNice to have\n• React\n• Java\nOur platform team loves writing about JavaScript on the engineering blog, come and read it with us any time.";
    expect(skills(text)).toEqual({ required: ["Java"], preferred: ["Kubernetes", "React"] });
  });
});

describe("experience", () => {
  const read = (text: string) => {
    const result = parseExperience(splitSections(text));
    return [result.experience_min_years, result.experience_max_years];
  };
  it.each([
    ["5+ years of experience in software", [5, null]],
    ["2 – 6 years of industry software experience", [2, 6]],
    ["4 years + experience in engineering", [4, null]],
    ["3 yrs experience with Java and 7+ years of total experience", [7, null]],
    ["For over 25 years we have been building software", [null, null]],
    ["Founded 10 years ago", [null, null]],
    ["Nice to have\n• 8+ years of experience", [null, null]],
  ])("%s", (text, expected) => expect(read(text)).toEqual(expected));
});

describe("employment type", () => {
  it.each([
    [null, "Software Engineer, Intern", "internship"],
    [null, "Product Designer, Internal Tools", null],
    [null, "Contracts Manager, Commercial Legal", null],
    [null, "GTM Recruiter (Fixed Term)", "contract"],
    ["FullTime", "Engineer", "full_time"],
    ["Part-time", "Barista", "part_time"],
  ])("%s / %s", (hint, title, expected) => expect(parseEmploymentType(hint, title)).toBe(expected));
});

describe("location", () => {
  it.each([
    ["Bengaluru, IN", "IN"], ["Indianapolis, IN", "US"], ["San Francisco, CA", "US"], ["Dublin OR Paris", "IE"],
    ["Remote US", "US"], ["Remote India", "IN"], ["Remote - California", "US"], ["DC, SF, NYC", "US"], ["Hong Kong", "HK"], ["Remote", null],
  ])("%s", (location, expected) => expect(parseCountry(location)).toBe(expected));
  it("prefers the country the source gives", () => expect(parseCountry("Singapore, Singapore", "SG")).toBe("SG"));
  it("only treats country names as countries when searching", () => {
    expect(countryCode("india")).toBe("IN");
    expect(countryCode("Bengaluru")).toBeNull();
  });
  it("does not guess the work mode", () => {
    expect(parseWorkMode(null, "Engineer", "Berlin")).toBeNull();
    expect(parseWorkMode("OnSite", "Engineer", null)).toBe("onsite");
    expect(parseWorkMode(null, "Engineer (Remote)", "Berlin")).toBe("remote");
  });
});

describe("salary in text", () => {
  it.each([
    ["The range is $153,000 - $296,000 USD", "US", [153000, 296000, "USD", "year"]],
    ["CA$120,000 to CA$150,000", "CA", [120000, 150000, "CAD", "year"]],
    ["₹18,00,000 – ₹24,00,000 a year", "IN", [1800000, 2400000, "INR", "year"]],
    ["$120,000 - $150,000", "SG", [null, null, null, null]],
    ["We raised $10,000 - $5,000", "US", [null, null, null, null]],
  ])("%s", (text, country, expected) => expect(Object.values(parseSalary(text, country))).toEqual(expected));
});

it("strips scripts and keeps list structure", () => {
  expect(htmlToText("<h2>Role</h2><script>alert(1)</script><ul><li>One</li><li>Two &amp; three</li></ul>")).toBe("Role\n• One\n• Two & three");
});

it("matches the same job across sources despite formatting", () => {
  expect(dedupeKey("Acme", "Sr. Engineer – Platform", "Berlin,  Germany")).toBe(dedupeKey("ACME", "Sr Engineer - Platform", "Berlin, Germany"));
  expect(dedupeKey("Acme", "Engineer", "Berlin")).not.toBe(dedupeKey("Acme", "Engineer", "Paris"));
});

it("skips an unreadable posting without losing the rest", () => {
  const good = { id: "1", title: "Engineer", jobUrl: "https://example.test/1", descriptionHtml: "<p>Hi</p>" };
  const { jobs, problems } = prepareJobs(
    ADAPTERS.ashby, [good, { id: 2 }, { ...good, id: "3", jobUrl: "javascript:alert(1)" }, { ...good, id: "4", isListed: false }], "Acme", matchers,
  );
  expect(jobs.map((job) => job.external_job_id)).toEqual(["1"]);
  expect(problems).toHaveLength(2);
});
