import { useState } from "react";
import axios from "axios";
import "./App.css";

type Job = {
  id?: string;
  title: string;
  company: string;
  location?: string;
  employmentType?: string;
  postedAt?: string;
  source?: string;
  description: string;
  applyLink: string;
  match?: number;
};

export default function JobAssistant() {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [query, setQuery] = useState("frontend developer");
  const [location, setLocation] = useState("New Jersey");
  const [country, setCountry] = useState("USA");
  const [datePosted, setDatePosted] = useState("all");
  const [employmentType, setEmploymentType] = useState("all");
  const [resumeText, setResumeText] = useState("");
  const [resumeFile, setResumeFile] = useState<File | null>(null);
  const [coverLetters, setCoverLetters] = useState<Record<string, string>>({});
  const [coverLetterErrors, setCoverLetterErrors] = useState<Record<string, string>>({});
  const [generatingFor, setGeneratingFor] = useState<string | null>(null);
  const getJobKey = (job: Job) => job.id ?? `${job.company}-${job.title}`;

  const fetchJobs = async () => {
    try {
      const response = await axios.get("http://localhost:5000/jobs", {
      params: {
      query,
      location,
      country,
      date_posted: datePosted,
      employment_type: employmentType,
      },
    });
    const data: Job[] = response.data?.jobs || [];
    setJobs(data.slice(0, 20));
    } catch (error) {
      console.error("Error fetching jobs:", error);
    }
  };

  const handleResumeUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setResumeFile(file);
    const reader = new FileReader();
    reader.onload = () => {
      setResumeText(reader.result as string);
    };
    reader.readAsText(file);
  };
  
  const calculateMatch = (resume: string, desc: string) => {
    if (!resume) return 0;
    const resumeWords = resume.toLowerCase().split(/\W+/);
    const descWords = desc.toLowerCase().split(/\W+/);
    let matchCount = 0;
    descWords.forEach((word) => {
      if (resumeWords.includes(word)) matchCount++;
    });
    return Math.min(100, Math.round((matchCount / descWords.length) * 100));
  };
  
  const sortedJobs = jobs
  .map((job) => ({
    ...job,
    match: calculateMatch(resumeText, job.description),
  }))

.sort((a, b) => (b.match || 0) - (a.match || 0));

const generateCoverLetter = async (job: Job) => {
  const jobKey = job.id ?? `${job.company}-${job.title}`;
  setGeneratingFor(jobKey);

  try {
    // Clear any old errors
    setCoverLetterErrors((prev) => ({ ...prev, [jobKey]: "" }));

    // Call YOUR backend (not the RapidAPI directly)
    const response = await axios.post("http://localhost:5000/cover-letter", {
      resumeText: resumeText, // The text from your file upload
      jobDescription: job.description
    });

    // Save the result into the state so it displays in the UI
    setCoverLetters((prev) => ({
      ...prev,
      [jobKey]: response.data.coverLetter
    }));

  } catch (error) {
    console.error("Frontend Error:", error);
    setCoverLetterErrors((prev) => ({
      ...prev,
      [jobKey]: "Error: Could not generate cover letter."
    }));
  } finally {
    setGeneratingFor(null);
  }
};

const matchesSelectedEmploymentType = (job: Job) => {
  if (employmentType === "all") return true;
  const normalized = (job.employmentType ?? "").toLowerCase();
  if (!normalized) return false;
  if (employmentType === "full-time") return normalized.includes("full");
  if (employmentType === "part-time") return normalized.includes("part");
  if (employmentType === "contract") return normalized.includes("contract");
  if (employmentType === "temporary") {
    return (
      normalized.includes("temporary") ||
      normalized.includes("temp") ||
      normalized.includes("seasonal")
    );
  }
  return true;
};

const matchedJobs =
  employmentType === "all"
    ? sortedJobs
    : sortedJobs.filter((job) => matchesSelectedEmploymentType(job));
const otherJobs =
  employmentType === "all"
    ? []
    : sortedJobs.filter((job) => !matchesSelectedEmploymentType(job));

return (
  <div className="job-assistant">
    <h2 className="job-assistant__title">Job Search Assistant</h2>
    
    <div className="job-assistant__form">
      <div className="job-assistant__field">
      <div className="job-assistant__label"> Title * </div>
      <input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="frontend developer"
        className="job-assistant__control"
      />
    </div>

    <div className="job-assistant__field">
      <div className="job-assistant__label">Location (location)</div>
      <input
        value={location}
        onChange={(e) => setLocation(e.target.value)}
        placeholder="New Jersey"
        className="job-assistant__control"
      />
    </div>

    <div className="job-assistant__field job-assistant__field--sm">
      <div className="job-assistant__label">Country (country)</div>
      <input
        value={country}
        onChange={(e) => setCountry(e.target.value)}
        placeholder="USA"
        className="job-assistant__control"
      />
    </div>

    <div className="job-assistant__field job-assistant__field--md">
      <div className="job-assistant__label">Date posted (date_posted)</div>
        <select
          value={datePosted}
          onChange={(e) => setDatePosted(e.target.value)}
          className="job-assistant__control"
        >
          <option value="all">Any time</option>
          <option value="today">Today</option>
          <option value="3days">Last 3 days</option>
          <option value="week">Last week</option>
          <option value="month">Last month</option>
        </select>
      </div>

      <div className="job-assistant__field job-assistant__field--md">
        <div className="job-assistant__label">Employment Type</div>
        <select
          value={employmentType}
          onChange={(e) => setEmploymentType(e.target.value)}
          className="job-assistant__control"
        >
          <option value="all">All</option>
          <option value="full-time">Full-time</option>
          <option value="part-time">Part-time</option>
          <option value="contract">Contract</option>
          <option value="temporary">Temporary</option>
        </select>
      </div>

      <button onClick={fetchJobs} className="job-assistant__submit">
        Search Jobs
      </button>
    </div>

    <br />
    <br />
    
    <div className="job-assistant__resume">
      <div className="job-assistant__label">Resume upload (optional)</div>
      <input type="file" accept=".txt,text/plain" onChange={handleResumeUpload} />
    </div>

    <br />
    <br />
    
    {employmentType !== "all" ? (
      <div className="job-assistant__filter-summary">
        {matchedJobs.length} result{matchedJobs.length === 1 ? "" : "s"} match
        {" "}
        <strong>{employmentType}</strong>
      </div>
    ) : null}

    {matchedJobs.map((job, index) => (
      <div
        key={job.id ?? `${job.company}-${job.title}-${index}`}
        className="job-assistant__card"
      >
      {coverLetterErrors[getJobKey(job)] ? (
        <div className="job-assistant__error">
          {coverLetterErrors[getJobKey(job)]}
        </div>
      ) : null}
      
      <h3>{job.title}</h3>
      <p>
        <strong>{job.company}</strong>
      </p>
      {job.location ? <p>{job.location}</p> : null}
      {job.employmentType ? <p>{job.employmentType}</p> : null}
      <p>Match: {job.match ?? 0}%</p>
      
      {job.applyLink ? (
        <a href={job.applyLink} target="_blank" rel="noreferrer">
        Apply Here
      </a>
      ) : (
        <p>No apply link provided.</p>
      )}

      <details>
        <summary>Job Description</summary>
        <p>{job.description}</p>
      </details>

      <button
        onClick={() => generateCoverLetter(job)}
        className="job-assistant__cover-letter-btn"
        disabled={generatingFor === getJobKey(job)}
      >
      {generatingFor === getJobKey(job)
        ? "Generating..."
        : "Generate Cover Letter"}
      </button>

      {coverLetters[getJobKey(job)] ? (
        <details className="job-assistant__cover-letter">
        <summary>Cover Letter</summary>
        <pre className="job-assistant__cover-letter-text">
        {coverLetters[getJobKey(job)]}
        </pre>
        </details>
      ) : null}
      </div>
      ))}

    {employmentType !== "all" && otherJobs.length > 0 ? (
      <>
        <div className="job-assistant__divider" />
        <div className="job-assistant__filter-summary">
          Other results ({otherJobs.length})
        </div>
        {otherJobs.map((job, index) => (
          <div
            key={`other-${job.id ?? `${job.company}-${job.title}-${index}`}`}
            className="job-assistant__card"
          >
          {coverLetterErrors[getJobKey(job)] ? (
            <div className="job-assistant__error">
              {coverLetterErrors[getJobKey(job)]}
            </div>
          ) : null}
          
          <h3>{job.title}</h3>
          <p>
            <strong>{job.company}</strong>
          </p>
          {job.location ? <p>{job.location}</p> : null}
          {job.employmentType ? <p>{job.employmentType}</p> : null}
          <p>Match: {job.match ?? 0}%</p>
          
          {job.applyLink ? (
            <a href={job.applyLink} target="_blank" rel="noreferrer">
            Apply Here
          </a>
          ) : (
            <p>No apply link provided.</p>
          )}

          <details>
            <summary>Job Description</summary>
            <p>{job.description}</p>
          </details>

          <button
            onClick={() => generateCoverLetter(job)}
            className="job-assistant__cover-letter-btn"
            disabled={generatingFor === getJobKey(job)}
          >
          {generatingFor === getJobKey(job)
            ? "Generating..."
            : "Generate Cover Letter"}
          </button>

          {coverLetters[getJobKey(job)] ? (
            <details className="job-assistant__cover-letter">
            <summary>Cover Letter</summary>
            <pre className="job-assistant__cover-letter-text">
            {coverLetters[getJobKey(job)]}
            </pre>
            </details>
          ) : null}
          </div>
        ))}
      </>
    ) : null}
    </div>
  );
}