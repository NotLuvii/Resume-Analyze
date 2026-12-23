import os
import re
from collections import Counter

from .parser import extract_text

# Predefined skill categories
TECHNICAL_KEYWORDS = [
    # Programming Languages
    "python", "java", "c#", "c++", "javascript", "typescript", "swift", "kotlin", 
    "ruby", "php", "go", "rust", "r", "scala", "perl", "sql", "nosql", "bash", 
    "powershell", "vhdl", "matlab", "assembly", "html", "css", "sass", "less",
    "apex", "objective-c", "fortran", "cobol", "julia",

    # Frameworks and Libraries
    "react", "angular", "vue", "svelte", "django", "flask", "fastapi", "spring", 
    "laravel", "rails", "node.js", "express", "nestjs", "nextjs", "nuxtjs", "asp.net", 
    "flutter", "react native", "ionic", "electron", "bootstrap", "material-ui", 
    "tailwindcss", "three.js", "chart.js", "d3.js", "ant design", "qt", "tkinter",

    # Cloud Platforms
    "aws", "azure", "google cloud platform", "gcp", "oracle cloud", "ibm cloud", 
    "salesforce", "digitalocean", "heroku", "cloudflare", "alibaba cloud", 
    "sap hana", "openstack", "red hat openshift",

    # Databases
    "mysql", "postgresql", "mongodb", "cassandra", "couchdb", "firebase", "sqlite", 
    "oracle", "dynamodb", "mariadb", "redis", "elasticsearch", "neo4j", "snowflake", 
    "redshift", "cosmos db", "clickhouse", "hbase", "arangodb", "timescaledb",

    # DevOps and CI/CD Tools
    "docker", "kubernetes", "jenkins", "terraform", "ansible", "puppet", "chef", 
    "circleci", "travisci", "gitlab ci", "github actions", "bitbucket pipelines", 
    "artifactory", "vagrant", "helm", "openshift", "bamboo", "spinnaker", 
    "azure devops",

    # Machine Learning and Data Science
    "tensorflow", "pytorch", "scikit-learn", "keras", "numpy", "pandas", "matplotlib", 
    "seaborn", "plotly", "jupyter", "hadoop", "spark", "hive", "pig", "airflow", 
    "data wrangling", "data pipelines", "etl", "mlflow", "opencv", "deep learning", 
    "nlp", "huggingface", "caffe", "xgboost", "lightgbm", "catboost", "databricks",

    # Game Development
    "unity", "unreal engine", "godot", "cryengine", "phaser", "game maker studio", 
    "cocos2d", "blender", "maya", "zbrush", "autodesk", "asset management", 
    "shader programming", "directx", "opengl", "vulkan", "havok", "crytek",

    # Mobile Development
    "android", "ios", "xcode", "android studio", "swiftui", "jetpack compose", "flutter", 
    "react native", "cordova", "xamarin", "kotlin multiplatform mobile",

    # Web Development
    "seo", "wcag", "web accessibility", "graphql", "rest", "soap", "websockets", 
    "swagger", "openapi", "json", "xml", "html", "css", "javascript",

    # Networking and Cybersecurity
    "wireshark", "nmap", "metasploit", "burpsuite", "tcpdump", "tls", "ssl", "vpn", 
    "firewalls", "osint", "penetration testing", "ethical hacking", "iso 27001", "soc2", 
    "pci dss", "gdpr", "hipaa", "siem", "zero trust", "splunk", "snort", "owasp", 
    "cyberark", "fortigate", "zscaler", "carbon black", "cisco", "ngfw", "palo alto",

    # Internet of Things (IoT)
    "mqtt", "coap", "zigbee", "z-wave", "ble", "lorawan", "aws iot", "google iot", 
    "azure iot", "raspberry pi", "arduino", "esp8266", "esp32", "iot edge computing",

    # Blockchain and Cryptography
    "ethereum", "bitcoin", "solidity", "web3", "hyperledger", "corda", "truffle", 
    "ganache", "ipfs", "cryptography", "rsa", "elliptic curve", "sha-256", "smart contracts",

    # Robotics and Embedded Systems
    "ros", "gazebo", "robotics", "arduino", "raspberry pi", "pid control", "px4", 
    "autonomous navigation", "embedded c", "vhdl", "fpga", "rtos", "micropython",

    # Big Data and Analytics
    "hadoop", "spark", "kafka", "hive", "pig", "mapreduce", "flink", "storm", 
    "druid", "superset", "tableau", "power bi", "qlikview", "splunk analytics",

    # Project Management and Agile Tools
    "jira", "trello", "asana", "monday.com", "clickup", "confluence", "scrum", 
    "kanban", "agile", "xp", "lean", "waterfall", "version control", "ci/cd",

    # General Tools
    "git", "github", "gitlab", "bitbucket", "svn", "powershell", "bash scripting", 
    "vscode", "intellij", "pycharm", "eclipse"
]


SOFT_SKILLS_KEYWORDS = [
    # Communication and Collaboration
    "communication", "collaboration", "teamwork", "public speaking", 
    "presentation skills", "negotiation", "active listening", 
    "cross-functional collaboration",

    # Problem-Solving and Critical Thinking
    "problem-solving", "critical thinking", "decision making", 
    "analytical skills", "troubleshooting", "logical reasoning", 
    "creative thinking",

    # Leadership and Management
    "leadership", "people management", "delegation", "mentoring", 
    "coaching", "conflict resolution", "team management", "influence", 
    "stakeholder management",

    # Time Management and Organization
    "time management", "organization", "multitasking", 
    "prioritization", "planning", "deadline management", 
    "scheduling",

    # Adaptability and Resilience
    "adaptability", "flexibility", "resilience", "stress management", 
    "change management", "growth mindset", "emotional intelligence",

    # Innovation and Creativity
    "creativity", "innovation", "brainstorming", "ideation", 
    "design thinking", "strategic thinking", "visionary thinking",

    # Attention to Detail
    "attention to detail", "accuracy", "thoroughness", "quality assurance"
]

# Skills whose names are also everyday words: only counted when written as a name ("Go", not "go").
EVERYDAY = {
    "go", "r", "rust", "swift", "less", "apex", "assembly", "julia", "rails", "express", "spring",
    "electron", "ionic", "oracle", "puppet", "chef", "helm", "bamboo", "vagrant", "spark", "hive", "pig",
    "caffe", "unity", "blender", "maya", "havok", "vulkan", "corda", "truffle", "storm", "druid",
    "superset", "eclipse", "phaser", "react",
}
# Everyday words even with a capital, at the start of a sentence: these need to be in capitals or mid-sentence.
ALL_CAPS = {"rest", "soap", "ble", "xp", "ros", "coap", "lean"}


def _pattern(skill):
    """How a skill may be written: "next.js" or "nextjs", "problem-solving" or "problem solving"."""
    words = re.split(r"[\s-]+", skill)
    written = r"[\s-]+".join(re.sub(r"(?:\\\.)?js$", r"\\.?js", re.escape(w)) if len(w) > 2 else re.escape(w) for w in words)
    if skill in ALL_CAPS:
        written = f"(?-i:{written.upper()})"
    elif skill in EVERYDAY:
        written = f"(?-i:{re.escape(skill.capitalize())}|{re.escape(skill.upper())})" if len(skill) > 1 else f"(?-i:{skill.upper()})"
    return written


_SKILLS = sorted(dict.fromkeys(TECHNICAL_KEYWORDS + SOFT_SKILLS_KEYWORDS), key=len, reverse=True)
_TECHNICAL = set(TECHNICAL_KEYWORDS)
# The longest name wins ("AWS IoT" before "AWS"), and a name can't be part of a longer word.
_FINDER = re.compile(
    r"(?<![\w+#&])(?:" + "|".join(f"(?P<s{i}>{_pattern(s)})" for i, s in enumerate(_SKILLS)) + r")(?![\w+#&])",
    re.IGNORECASE,
)
# "Go the extra mile", "Express ideas": a capital that only starts a sentence isn't a name.
_STARTS_SENTENCE = re.compile(r"(?:^|[.!?:•\n])\s*$")
_NAME_FOLLOWS = re.compile(r"\s*(?:[,/;.)\n(]|$|and\b|or\b)")


def find_skills(text):
    """Every listed skill in the text, in order, as (skill, start, end), repeats included."""
    found = []
    for m in _FINDER.finditer(text):
        skill = _SKILLS[int(m.lastgroup[1:])]
        if skill in EVERYDAY and _STARTS_SENTENCE.search(text, max(0, m.start() - 4), m.start()) and not _NAME_FOLLOWS.match(text, m.end()):
            continue
        found.append((skill, m.start(), m.end()))
    return found


def marked(text):
    """The text in pieces, each skill in a piece of its own."""
    pieces, at = [], 0
    for skill, start, end in find_skills(text):
        if start > at:
            pieces.append({"text": text[at:start], "skill": None})
        pieces.append({"text": text[start:end], "skill": skill})
        at = end
    if at < len(text):
        pieces.append({"text": text[at:], "skill": None})
    return pieces


def evidence_for(skill, text, room=58):
    """The line that first names a skill, cut around it if it's long."""
    where = next(((start, end) for s, start, end in find_skills(text) if s == skill), None)
    if where is None:
        return None
    start, end = where
    line_start = text.rfind("\n", 0, start) + 1
    line_end = text.find("\n", end)
    line_end = len(text) if line_end == -1 else line_end
    if line_end - line_start <= room + 20:
        return text[line_start:line_end].strip()
    around = (room - (end - start)) // 2
    a, b = max(line_start, start - around), min(line_end, end + around)
    if a > line_start:
        a = text.rfind(" ", line_start, a) + 1 or a
    if b < line_end and text.find(" ", b, line_end) != -1:
        b = text.find(" ", b, line_end)
    return ("…" if a > line_start else "") + text[a:b].strip() + ("…" if b < line_end else "")


def extract_keywords_pipeline(text):
    skills = {skill for skill, _, _ in find_skills(text)}
    return {
        "technical_skills": sorted(skills & _TECHNICAL),
        "soft_skills": sorted(skills - _TECHNICAL),
        "weights": calculate_keyword_weights(text),
        "times": Counter(skill for skill, _, _ in find_skills(text)),
        "text": text,
    }


def calculate_keyword_weights(job_description):
    """
    How much each skill in a job description counts towards the relevance score: its share of
    all the skill mentions in the posting, so a skill named three times weighs three times as
    much as one named once. The weights add up to 1.
    """
    counts = Counter(skill for skill, _, _ in find_skills(job_description))
    total = sum(counts.values())
    return {skill: count / total for skill, count in counts.items()}


def analyze_resume(resume_text, job_keywords):
    extracted_keywords = extract_keywords_pipeline(resume_text)
    technical_matched = set(extracted_keywords["technical_skills"]) & set(job_keywords["technical_skills"])
    soft_matched = set(extracted_keywords["soft_skills"]) & set(job_keywords["soft_skills"])
    gap = {
        "missing_technical": list(set(job_keywords["technical_skills"]) - technical_matched),
        "missing_soft": list(set(job_keywords["soft_skills"]) - soft_matched)
    }
    # Relevance: the weighted share of the posting's skills that the resume also mentions, 0-100.
    weights = job_keywords.get("weights", {})
    score = 100 * sum(weights.get(skill, 0) for skill in technical_matched | soft_matched)
    # Each skill the posting names, most weight first, with the line of the resume that shows it.
    skills = [{
        "skill": skill,
        "kind": "technical" if skill in _TECHNICAL else "soft",
        "times": job_keywords["times"][skill],
        "weight": 100 * weight,
        "evidence": evidence_for(skill, resume_text),
    } for skill, weight in sorted(weights.items(), key=lambda item: -item[1])]
    return {
        "matched_technical": list(technical_matched),
        "matched_soft": list(soft_matched),
        "gap_analysis": gap,
        "relevance_score": round(score, 1),
        "skills": skills,
        "posting": marked(job_keywords["text"]),
    }

def analyze_resume_file(file_path, job_keywords):
    """Analyzes a resume file on disk (PDF or DOCX), for the desktop version."""
    with open(file_path, "rb") as stream:
        text = extract_text(stream, os.path.basename(file_path))
    return {
        "File Name": os.path.basename(file_path),
        "File Path": file_path,
        **analyze_resume(text, job_keywords)
    }

def generate_interview_questions(job_description):
    """
    Analyze job description keywords and suggest potential interview questions.
    """
    keywords = extract_keywords_pipeline(job_description)  # Reuse your existing keyword extraction function
    questions = []

    # Technical Skills-Based Questions
    for skill in keywords["technical_skills"]:
        questions.extend([
            f"Can you explain your experience with {skill}?",
            f"How have you applied {skill} in previous projects?",
            f"What challenges have you faced while using {skill}?",
            f"Can you describe an innovative way you've used {skill} to solve a problem?",
            f"How would you improve your proficiency with {skill}?",
            f""
        ])

    # Soft Skills-Based Questions
    for skill in keywords["soft_skills"]:
        questions.extend([
            f"How do you demonstrate {skill} in a team setting?",
            f"Can you provide an example where {skill} helped you overcome a challenge?",
            f"How would you rate your {skill}, and why?",
            f"How do you ensure consistent {skill} in high-pressure environments?",
            f"Describe a situation where {skill} was crucial to the success of a project.",
            f""
        ])

    # General Career-Related Questions
    questions.extend([
        "Why are you interested in this role?",
        "What do you know about our company?",
        "How do you stay updated with the latest trends in your field?",
        "What motivates you to perform well in a job?",
        "How do you see yourself growing in this position over the next 3–5 years?"
    ])

    # Situational and Behavioral Questions
    questions.extend([
        "Describe a time when you had to lead a team under tight deadlines.",
        "Can you share an example of a challenging problem you solved?",
        "How do you handle conflicts within a team?",
        "What would you do if you disagreed with your manager’s decision?",
        "Can you provide an example of a project where you worked collaboratively with a cross-functional team?"
    ])

    # Questions About Work Experience
    questions.extend([
        "Can you walk us through a key project you worked on?",
        "What was your role in the project, and how did you contribute to its success?",
        "What would you say is your greatest professional achievement?",
        "How do you prioritize tasks when working on multiple projects simultaneously?",
        "What have you learned from a failure in your previous roles?"
    ])

    # Questions for Leadership and Initiative
    questions.extend([
        "Have you ever taken initiative to improve a process or solve a problem?",
        "Can you share an example of how you motivated your team during a tough project?",
        "How do you ensure effective communication as a team leader?",
        "What strategies do you use to delegate tasks effectively?",
        "Describe a time you had to make a difficult decision as a leader."
    ])

    # Technical Problem-Solving
    questions.extend([
        "How would you debug a complex technical issue?",
        "Can you describe your process for reviewing code?",
        "How do you stay updated with new technologies or programming languages?",
        "What steps would you take to optimize system performance?",
        "Describe a time you worked on integrating new technologies into an existing system."
    ])

    # Teamwork and Collaboration
    questions.extend([
        "How do you approach working with team members who have different work styles?",
        "Can you share an example of a successful collaboration?",
        "How do you handle disagreements or conflicting ideas within a team?",
        "What role do you usually take in team projects?",
        "How do you ensure your contributions align with team goals?"
    ])

    # Questions on Learning and Adaptability
    questions.extend([
        "Can you share a time when you had to learn a new skill quickly?",
        "How do you adapt to changes in project requirements?",
        "What steps do you take to improve your professional skills?",
        "Describe a time when you had to pivot from an original plan to achieve a goal.",
        "How do you handle feedback or criticism from peers or managers?"
    ])

    return questions
