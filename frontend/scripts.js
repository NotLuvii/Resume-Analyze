document.addEventListener("DOMContentLoaded", () => {
    "use strict";

    const form = document.getElementById("upload-form");
    const analyzeBtn = document.getElementById("analyze-btn");
    const jobDescriptionField = document.getElementById("job-description");
    const resumeField = document.getElementById("resume");
    const drop = document.getElementById("drop");
    const dropText = document.getElementById("drop-text");
    const status = document.getElementById("status");
    const results = document.getElementById("results");
    const empty = document.getElementById("empty");
    const busy = document.getElementById("busy");
    const analysis = document.getElementById("analysis-container");
    const questionsSection = document.getElementById("questions-section");
    const questionsBox = document.getElementById("questions");
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

    // How skills are written, for display only. Matching is unchanged and happens on the server.
    const DISPLAY = {
        "python": "Python", "java": "Java", "c#": "C#", "c++": "C++", "javascript": "JavaScript",
        "typescript": "TypeScript", "swift": "Swift", "kotlin": "Kotlin", "ruby": "Ruby", "php": "PHP",
        "go": "Go", "rust": "Rust", "r": "R", "scala": "Scala", "perl": "Perl", "sql": "SQL",
        "nosql": "NoSQL", "bash": "Bash", "powershell": "PowerShell", "vhdl": "VHDL", "matlab": "MATLAB",
        "html": "HTML", "css": "CSS", "sass": "Sass", "react": "React", "angular": "Angular", "vue": "Vue",
        "svelte": "Svelte", "django": "Django", "flask": "Flask", "fastapi": "FastAPI", "spring": "Spring",
        "express": "Express", "nestjs": "NestJS", "nextjs": "Next.js", "nuxtjs": "Nuxt", "asp.net": "ASP.NET",
        "flutter": "Flutter", "bootstrap": "Bootstrap", "tailwindcss": "Tailwind CSS", "three.js": "three.js",
        "d3.js": "D3.js", "aws": "AWS", "azure": "Azure", "gcp": "GCP", "google cloud platform": "Google Cloud Platform",
        "heroku": "Heroku", "cloudflare": "Cloudflare", "mysql": "MySQL", "postgresql": "PostgreSQL",
        "mongodb": "MongoDB", "firebase": "Firebase", "sqlite": "SQLite", "oracle": "Oracle", "dynamodb": "DynamoDB",
        "redis": "Redis", "elasticsearch": "Elasticsearch", "snowflake": "Snowflake", "docker": "Docker",
        "kubernetes": "Kubernetes", "jenkins": "Jenkins", "terraform": "Terraform", "ansible": "Ansible",
        "github actions": "GitHub Actions", "gitlab ci": "GitLab CI", "helm": "Helm", "tensorflow": "TensorFlow",
        "pytorch": "PyTorch", "scikit-learn": "scikit-learn", "keras": "Keras", "numpy": "NumPy", "pandas": "pandas",
        "matplotlib": "Matplotlib", "jupyter": "Jupyter", "hadoop": "Hadoop", "spark": "Spark", "airflow": "Airflow",
        "etl": "ETL", "mlflow": "MLflow", "opencv": "OpenCV", "nlp": "NLP", "databricks": "Databricks",
        "android": "Android", "ios": "iOS", "xcode": "Xcode", "swiftui": "SwiftUI", "seo": "SEO", "wcag": "WCAG",
        "graphql": "GraphQL", "rest": "REST", "soap": "SOAP", "websockets": "WebSockets", "git": "Git",
        "linux": "Linux", "agile": "Agile", "scrum": "Scrum", "jira": "Jira", "tableau": "Tableau",
    };
    const display = (skill) => DISPLAY[skill] || skill.replace(/(^|[\s-])\p{Ll}/gu, (m) => m.toUpperCase());

    /* ── Status and states ── */
    function setStatus(text, isError) {
        status.textContent = text;
        status.classList.toggle("is-error", Boolean(isError));
    }
    function show(state) {
        empty.hidden = state !== "empty";
        busy.hidden = state !== "busy";
        analysis.hidden = state !== "analysis";
        results.setAttribute("aria-busy", state === "busy" ? "true" : "false");
    }

    /* ── The resume: click, keyboard or drop ── */
    const ACCEPTED = /\.(pdf|docx)$/i;
    function describeFile() {
        const file = resumeField.files[0];
        drop.classList.toggle("has-file", Boolean(file));
        dropText.innerHTML = "";
        if (file) {
            dropText.append(file.name);
            const small = document.createElement("small");
            small.textContent = "Choose a different file";
            dropText.append(small);
        } else {
            dropText.textContent = "Choose a PDF or Word file, or drop it here";
        }
    }
    resumeField.addEventListener("change", () => {
        describeFile();
        setStatus("");
    });
    ["dragenter", "dragover"].forEach((type) =>
        drop.addEventListener(type, (e) => {
            e.preventDefault();
            drop.classList.add("is-over");
        })
    );
    ["dragleave", "drop"].forEach((type) =>
        drop.addEventListener(type, () => drop.classList.remove("is-over"))
    );
    drop.addEventListener("drop", (e) => {
        e.preventDefault();
        const file = e.dataTransfer.files[0];
        if (!file) return;
        const list = new DataTransfer();
        list.items.add(file);
        resumeField.files = list.files;
        describeFile();
        setStatus("");
    });
    jobDescriptionField.addEventListener("input", () => setStatus(""));

    /* ── Rendering the analysis ── */
    function chips(listId, matched, missing) {
        const ul = document.getElementById(listId);
        ul.innerHTML = "";
        const add = (skill, kind) => {
            const li = document.createElement("li");
            li.className = "chip " + kind;
            li.textContent = display(skill);
            const sr = document.createElement("span");
            sr.className = "visually-hidden";
            sr.textContent = kind === "matched" ? " (in the resume)" : " (missing)";
            li.append(sr);
            ul.append(li);
        };
        [...matched].sort().forEach((s) => add(s, "matched"));
        [...missing].sort().forEach((s) => add(s, "missing"));
        if (!matched.length && !missing.length) {
            const li = document.createElement("li");
            li.className = "chip none";
            li.textContent = "None in the posting";
            ul.append(li);
        }
    }

    // The server sends one flat list, with an empty string after each skill's questions.
    function groupQuestions(questions) {
        const groups = [];
        let current = [];
        questions.forEach((q) => {
            if (q === "") {
                if (current.length) groups.push(current);
                current = [];
            } else {
                current.push(q);
            }
        });
        if (current.length) groups.push(current);
        return groups.map((items) => {
            const tech = items[0].match(/^Can you explain your experience with (.+)\?$/);
            const soft = items[0].match(/^How do you demonstrate (.+) in a team setting\?$/);
            const skill = tech ? tech[1] : soft ? soft[1] : null;
            const shown = tech
                ? items.map((q) => q.split(skill).join(display(skill)))
                : items;
            return { title: skill ? display(skill) : "General questions", items: shown };
        });
    }

    function renderQuestions(questions) {
        questionsBox.innerHTML = "";
        const groups = groupQuestions(questions || []);
        questionsSection.hidden = groups.length === 0;
        groups.forEach((g) => {
            const details = document.createElement("details");
            const summary = document.createElement("summary");
            summary.append(g.title + " ");
            const count = document.createElement("span");
            count.className = "count";
            count.textContent = g.items.length + (g.items.length === 1 ? " question" : " questions");
            summary.append(count);
            const ol = document.createElement("ol");
            g.items.forEach((q) => {
                const li = document.createElement("li");
                li.textContent = q;
                ol.append(li);
            });
            details.append(summary, ol);
            questionsBox.append(details);
        });
    }

    function render(result) {
        const a = result.analysis;
        const score = a.relevance_score;
        document.getElementById("relevance-score").textContent = `${score}%`;
        document.getElementById("score-fill").style.setProperty("--p", String(score / 100));
        const bar = document.getElementById("score-bar");
        bar.setAttribute("aria-valuenow", String(score));
        bar.setAttribute("aria-valuetext", `${score}%`);
        chips("technical-chips", a.matched_technical, a.gap_analysis.missing_technical);
        chips("soft-chips", a.matched_soft, a.gap_analysis.missing_soft);
        renderQuestions(result.questions);
        show("analysis");
        analysis.classList.remove("is-new");
        void analysis.offsetWidth;
        analysis.classList.add("is-new");
        if (results.getBoundingClientRect().top > window.innerHeight * 0.6) {
            results.scrollIntoView({ behavior: reduceMotion.matches ? "auto" : "smooth", block: "start" });
        }
    }

    /* ── Analyze ── */
    form.addEventListener("submit", async (e) => {
        e.preventDefault();
        const jobDescription = jobDescriptionField.value.trim();
        const resumeFile = resumeField.files[0];

        if (!jobDescription) {
            setStatus("Paste a job posting first.", true);
            jobDescriptionField.focus();
            return;
        }
        if (!resumeFile) {
            setStatus("Add a resume: a PDF or Word (.docx) file.", true);
            resumeField.focus();
            return;
        }
        if (!ACCEPTED.test(resumeFile.name)) {
            setStatus("That file isn’t a PDF or Word (.docx) file.", true);
            resumeField.focus();
            return;
        }

        const formData = new FormData();
        formData.append("job_description", jobDescription);
        formData.append("resume", resumeFile);

        setStatus("");
        analyzeBtn.disabled = true;
        analyzeBtn.textContent = "Analyzing…";
        show("busy");
        try {
            const response = await fetch("/upload", { method: "POST", body: formData });
            const result = await response.json();
            if (result.error) {
                show("empty");
                setStatus(result.error, true);
            } else {
                render(result);
            }
        } catch (error) {
            show("empty");
            setStatus("Couldn’t reach the analyzer. Is the server running (python app.py)?", true);
        } finally {
            analyzeBtn.disabled = false;
            analyzeBtn.textContent = "Analyze";
        }
    });
});
