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
    const mirror = document.getElementById("mirror");
    const analysis = document.getElementById("analysis-container");
    const questionsSection = document.getElementById("questions-section");
    const questionsBox = document.getElementById("questions");
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

    // How skills are written, for display only. Matching is unchanged and happens on the server.
    const DISPLAY = {
        "python": "Python", "node.js": "Node.js", "power bi": "Power BI", "json": "JSON", "xml": "XML", "github": "GitHub", "gitlab": "GitLab", "ci/cd": "CI/CD", "openapi": "OpenAPI", "problem-solving": "Problem solving", "java": "Java", "c#": "C#", "c++": "C++", "javascript": "JavaScript",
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
    const NOTE = status.textContent;

    /* ── Status and states ── */
    function setStatus(text, isError) {
        status.textContent = text || NOTE;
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
        } else {
            dropText.textContent = "Choose a resume, or drop it here";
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
    // Marks belong to the posting that was compared; editing it clears them.
    jobDescriptionField.addEventListener("input", () => {
        mirror.textContent = "";
        setStatus("");
    });
    jobDescriptionField.addEventListener("scroll", () => {
        mirror.scrollTop = jobDescriptionField.scrollTop;
    });

    /* ── Rendering the analysis ── */
    function el(tag, className, text) {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (text !== undefined) node.textContent = text;
        return node;
    }
    function markPosting(pieces, found) {
        mirror.textContent = "";
        pieces.forEach((piece) => {
            if (!piece.skill) return mirror.append(piece.text);
            const mark = el("mark", found.has(piece.skill) ? "found" : "missing", piece.text);
            mark.dataset.skill = piece.skill;
            mirror.append(mark);
        });
        mirror.append("\u200b"); // a trailing newline needs something after it to take up a line
        mirror.scrollTop = jobDescriptionField.scrollTop;
    }
    // Pointing at a skill shows it in the posting and in the bar.
    function pointAt(skill) {
        document.querySelectorAll("[data-skill]").forEach((n) => n.classList.toggle("is-on", skill !== null && n.dataset.skill === skill));
    }
    function renderSkills(skills) {
        const shares = document.getElementById("score-bar");
        const list = document.getElementById("skills");
        shares.textContent = list.textContent = "";
        const inOrder = [...skills.filter((s) => s.evidence !== null), ...skills.filter((s) => s.evidence === null)];
        inOrder.forEach((s) => {
            const kind = s.evidence !== null ? "found" : "missing";
            const share = el("span", kind);
            share.style.flexGrow = String(s.weight);
            share.dataset.skill = s.skill;
            shares.append(share);
            const li = el("li");
            li.dataset.skill = s.skill;
            const name = el("p", "skill-name");
            name.append(el("mark", kind, display(s.skill)));
            if (s.times > 1) name.append(el("span", "times", "named " + (s.times === 2 ? "twice" : s.times + " times")));
            li.append(name, el("p", "evidence", s.evidence !== null ? "“" + s.evidence.replace(/^[•▪●*-]\s*/, "") + "”" : "Not in the resume"));
            li.addEventListener("pointerenter", () => pointAt(s.skill));
            li.addEventListener("pointerleave", () => pointAt(null));
            list.append(li);
        });
        const found = skills.filter((s) => s.evidence !== null).length;
        shares.setAttribute("aria-label", found + " of " + skills.length + " skills found");
        if (!skills.length) list.append(el("li", "", "The posting doesn't name any skill on the list."));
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
        const score = Math.round(a.relevance_score);
        document.getElementById("relevance-score").textContent = `${score}%`;
        markPosting(a.posting, new Set(a.skills.filter((k) => k.evidence !== null).map((k) => k.skill)));
        renderSkills(a.skills);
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
        formData.append("job_description", jobDescriptionField.value);
        formData.append("resume", resumeFile);

        setStatus("");
        analyzeBtn.disabled = true;
        analyzeBtn.textContent = "Comparing…";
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
            analyzeBtn.textContent = "Compare";
        }
    });
});
