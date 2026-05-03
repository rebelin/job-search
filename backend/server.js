import "dotenv/config";
import express from "express";
import axios from "axios";
import cors from "cors";

const app = express();
app.use(cors());
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true, limit: "10mb" }));

const RAPIDAPI_KEY = process.env.RAPIDAPI_KEY;
const RAPIDAPI_HOST = "jsearch.p.rapidapi.com";
const COVER_RAPIDAPI_HOST = process.env.COVER_RAPIDAPI_HOST ?? "";
const COVER_RAPIDAPI_PATH = process.env.COVER_RAPIDAPI_PATH ?? "";
const COVER_RAPIDAPI_METHOD = (process.env.COVER_RAPIDAPI_METHOD ?? "POST").toUpperCase();

function buildCoverLetterPrompt({ resumeText, ui, job }) {
    const safeResume = (resumeText ?? "").toString().trim();
    const trimmedResume = safeResume
        ? safeResume.slice(0, 5000)
        : "No resume provided.";

    return [
        "Write a professional, concise cover letter in plain text.",
        "Use 3-5 short paragraphs and keep it under 320 words.",
        "",
        `Role searched by user: ${(ui?.query ?? "").toString()}`,
        `Preferred location: ${(ui?.location ?? "").toString()}`,
        `Country: ${(ui?.country ?? "").toString()}`,
        `Date posted filter: ${(ui?.date_posted ?? "").toString()}`,
        `Employment type filter: ${(ui?.employment_type ?? "").toString()}`,
        "",
        `Target job title: ${(job?.title ?? "").toString()}`,
        `Target company: ${(job?.company ?? "").toString()}`,
        `Job location: ${(job?.location ?? "").toString()}`,
        `Employment type: ${(job?.employmentType ?? "").toString()}`,
        "Job description:",
        (job?.description ?? "").toString().slice(0, 4000),
        "",
        "Resume:",
        trimmedResume,
    ].join("\n");
}

function extractCoverLetterText(apiData) {
    if (Array.isArray(apiData)) {
        const first = apiData[0];
        if (typeof first === "string") return first.trim();
        if (first && typeof first === "object" && typeof first.generated_text === "string") {
            return first.generated_text.trim();
        }
    }
    if (apiData && typeof apiData === "object" && typeof apiData.generated_text === "string") {
        return apiData.generated_text.trim();
    }
    if (typeof apiData === "string") return apiData.trim();
    return "";
}

function extractNestedText(data, candidates) {
    if (!data || typeof data !== "object") return "";
    for (const key of candidates) {
        if (typeof data[key] === "string" && data[key].trim()) {
            return data[key].trim();
        }
    }
    return "";
}

function buildJSearchQuery({ query, location }) {
    const q = (query ?? "").toString().trim();
    const loc = (location ?? "").toString().trim();

    if (!q && !loc) return "";
    if (q && !loc) return q;
    if (!q && loc) return `jobs in ${loc}`;

    return `${q} jobs in ${loc}`;
}

app.get("/jobs", async (req, res) => {
    try {
        if (!RAPIDAPI_KEY) {
            return res.status(500).json({
                error: "Missing RAPIDAPI_KEY on server",
            });
        }
    
        const {
            query,
            location,
            page = "1",
            num_pages = "1",
            country = "us",
            date_posted = "all",
            employment_type = "all",
        } = req.query;

        const builtQuery = buildJSearchQuery({ query, location });
        if (!builtQuery) {
            return res.status(400).json({
                error: "Please provide query and/or location",
            });
        }

        const response = await axios.get(`https://${RAPIDAPI_HOST}/search`, {
            params: {
                query: builtQuery,
                page,
                num_pages,
                country,
                date_posted,
            },

            headers: {
                "Content-Type": "application/x-www-form-urlencoded",
                "x-rapidapi-host": RAPIDAPI_HOST,
                "x-rapidapi-key": RAPIDAPI_KEY,
            },
        });

        const rawJobs = response?.data?.data ?? [];
        const jobs = rawJobs
        .map((j) => ({
            id: j.job_id ?? j.job_apply_link ?? `${j.employer_name ?? ""}-${j.job_title ?? ""}`,
            title: j.job_title ?? "",
            company: j.employer_name ?? "",
            location:
            j.job_city || j.job_state || j.job_country
            ? [j.job_city, j.job_state, j.job_country].filter(Boolean).join(", ")
            : j.job_location ?? "",
            employmentType: j.job_employment_type ?? "",
            postedAt: j.job_posted_at_datetime_utc ?? "",
            description: j.job_description ?? "",
            applyLink: j.job_apply_link ?? j.job_google_link ?? "",
            source: j.job_publisher ?? "",
        }));

        res.json({
            query: {
                query: builtQuery,
                page: Number(page),
                num_pages: Number(num_pages),
                country,
                date_posted,
                employment_type,
            },
            jobs,
            raw: response.data,
        });

    } catch (error) {
        if (axios.isAxiosError(error)) {
            const status = error.response?.status ?? 500;
            const message =
                (error.response?.data && typeof error.response.data === "object" && "message" in
                error.response.data
                ? error.response.data.message
                : undefined) ?? error.message;
        
            console.error("JSearch request failed:", status, message);
            return res.status(status).json({
                error: "Failed to fetch jobs",
                upstream: { status, message },
            });
        }
        console.error(error);
        res.status(500).json({ error: "Failed to fetch jobs" });
        }
});

app.post("/cover-letter", async (req, res) => {
    try {
        const { resumeText = "", jobDescription = "" } = req.body ?? {};
        
        // 1. SAFEGUARDS: AI endpoints often throw 422 if text is empty or too long. 
        // We will provide fallback text and trim long strings to 3,000 characters.
        const safeResume = resumeText.trim() || "Software Engineer looking for a new role.";
        const safeJob = jobDescription.trim() || "Software Developer position.";
        
        const requestUrl = `https://${COVER_RAPIDAPI_HOST}${COVER_RAPIDAPI_PATH}`;
        
        const encodedParams = new URLSearchParams();
        encodedParams.set('additional_info', "I am currently pursuing a Master in Business and Science with a concentration in Product Design.");
        //encodedParams.set('cv', ""); 
        encodedParams.set('resume_content', safeResume.substring(0, 3000)); 
        encodedParams.set('job_description', safeJob.substring(0, 3000));

        const response = await axios({
            method: COVER_RAPIDAPI_METHOD,
            url: requestUrl,
            headers: {
                "Content-Type": "application/x-www-form-urlencoded",
                "x-rapidapi-host": COVER_RAPIDAPI_HOST,
                "x-rapidapi-key": RAPIDAPI_KEY,
            },
            data: encodedParams,
        });

        console.log("🚨 EXACT API RESPONSE:", JSON.stringify(response.data, null, 2));

        const coverLetter =
            extractCoverLetterText(response.data) ||
            extractNestedText(response.data, [
                "content", "cover_letter", "coverLetter", "letter", "output", "result", "message", "text"
            ]);
            
        if (!coverLetter) {
            return res.status(502).json({ error: "Empty response from API" });
        }

        res.json({ coverLetter });
    } catch (error) {
        // 2. ADVANCED LOGGING: This will print the EXACT reason for the 422 error
        if (axios.isAxiosError(error)) {
            console.error("🚨 RAPIDAPI 422 ERROR DETAILS:", JSON.stringify(error.response?.data, null, 2));
            return res.status(error.response?.status ?? 500).json({
                error: "Failed to generate cover letter",
                details: error.response?.data
            });
        }
        res.status(500).json({ error: "Failed to generate cover letter" });
    }
});

app.listen(5000, () => console.log("Server running on port 5000"));