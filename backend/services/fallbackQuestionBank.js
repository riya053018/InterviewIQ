const ROLE_TOPICS = {
  'Frontend Developer': [
    'React & Component Lifecycle',
    'JavaScript Closures & Async',
    'Browser Rendering & Performance',
    'CSS Layout & Accessibility',
    'State Management',
  ],
  'Backend Developer': [
    'REST API Design',
    'Database Indexing & Transactions',
    'Authentication & Security',
    'Caching & Rate Limiting',
    'Error Handling & Logging',
  ],
  'Full Stack Developer': [
    'Frontend-Backend Integration',
    'RESTful APIs & HTTP',
    'Relational Database Design',
    'Authentication & Session Security',
    'Application Performance',
  ],
  'Data Analyst': [
    'SQL Joins & Window Functions',
    'Data Cleaning & Validation',
    'Exploratory Data Analysis',
    'KPIs & Dashboard Design',
    'A/B Testing Basics',
  ],
  'Data Scientist': [
    'Bias-Variance Tradeoff',
    'Feature Engineering',
    'Model Evaluation Metrics',
    'Hypothesis Testing',
    'Overfitting & Regularization',
  ],
  'Machine Learning Engineer': [
    'ML Pipelines & Deployment',
    'Model Serving & Latency',
    'Feature Stores & Drift',
    'Optimization & Loss Functions',
    'Distributed Training',
  ],
  'AI Engineer': [
    'Prompt Engineering & Structured Output',
    'RAG & Vector Search',
    'LLM Evaluation & Guardrails',
    'Token Limits & Latency',
    'AI Safety & Hallucination Mitigation',
  ],
  'Java Developer': [
    'JVM & Garbage Collection',
    'OOP & Design Patterns',
    'Spring Boot & Dependency Injection',
    'Concurrency & Multithreading',
    'Java Streams & Collections',
  ],
  'Python Developer': [
    'Python Data Model & Decorators',
    'Asyncio & Concurrency',
    'FastAPI / Django Architecture',
    'Memory Management & GIL',
    'Testing & Packaging',
  ],
  'DevOps Engineer': [
    'CI/CD Pipelines',
    'Docker & Containerization',
    'Kubernetes Orchestration',
    'Infrastructure as Code',
    'Monitoring & Incident Response',
  ],
  'QA Engineer': [
    'Test Pyramid & Strategy',
    'API & Integration Testing',
    'Playwright / Selenium Automation',
    'Bug Triage & Root Cause Analysis',
    'Performance & Load Testing',
  ],
};

const DEFAULT_TOPICS = [
  'Core Technical Foundations',
  'System Design & Architecture',
  'Debugging & Problem Solving',
  'Data Structures & Algorithms',
  'Code Quality & Testing',
];

function buildQuestionPool(config) {
  const role = config.jobRole || 'Software Developer';
  const difficulty = config.difficulty || 'Medium';
  const interviewType = config.interviewType || 'Technical Interview';
  const focus = config.focusTopics ? config.focusTopics.split(',')[0].trim() : '';
  const topics = ROLE_TOPICS[role] || DEFAULT_TOPICS;

  const pool = [
    {
      questionText: `For a ${role} role (${difficulty} level), explain the core architectural principles you follow when designing a maintainable module${focus ? ` involving ${focus}` : ''}.`,
      category: 'Technical knowledge',
      topic: focus || topics[0],
      difficulty,
      expectedConcepts: ['Modularity', 'Separation of concerns', 'Maintainability', 'Trade-offs'],
      evaluationCriteria: ['Technical accuracy', 'Clarity', 'Practical examples'],
      suggestedTimeSeconds: 180,
    },
    {
      questionText: `Walk through a challenging bug or performance bottleneck you might encounter as a ${role} in ${topics[1] || topics[0]}. How would you diagnose and resolve it step by step?`,
      category: 'Problem solving',
      topic: topics[1] || topics[0],
      difficulty,
      expectedConcepts: ['Root cause analysis', 'Profiling/logging', 'Verification', 'Prevention'],
      evaluationCriteria: ['Structured debugging', 'Completeness', 'Real-world practicality'],
      suggestedTimeSeconds: 210,
    },
    {
      questionText: `Compare two common approaches or tools used in ${topics[2] || role}. When would you choose one over the other?`,
      category: 'Programming concepts',
      topic: topics[2] || role,
      difficulty,
      expectedConcepts: ['Comparison criteria', 'Performance/scalability trade-offs', 'Use cases'],
      evaluationCriteria: ['Conceptual understanding', 'Balanced trade-offs', 'Relevance'],
      suggestedTimeSeconds: 180,
    },
    {
      questionText: `Imagine a production feature in a ${role} project suddenly experiences high latency or errors under load. What immediate and long-term steps would you take?`,
      category: 'Scenario-based questions',
      topic: topics[3] || 'Reliability & Scaling',
      difficulty,
      expectedConcepts: ['Monitoring/triage', 'Rollback or mitigation', 'Root cause fix', 'Post-mortem'],
      evaluationCriteria: ['Prioritization', 'Technical depth', 'Communication clarity'],
      suggestedTimeSeconds: 210,
    },
    {
      questionText: `Describe a project you have built or studied that demonstrates your readiness as a ${role}. What was the hardest technical decision you made?`,
      category: 'Project-based questions',
      topic: 'Project Architecture',
      difficulty,
      expectedConcepts: ['Problem statement', 'Architecture choice', 'Trade-offs', 'Outcome'],
      evaluationCriteria: ['Ownership', 'Technical clarity', 'Reflection'],
      suggestedTimeSeconds: 180,
    },
    {
      questionText: `How do you ensure security, input validation, and data integrity when building applications as a ${role}?`,
      category: 'Technical knowledge',
      topic: 'Security & Validation',
      difficulty,
      expectedConcepts: ['Input validation', 'Authentication/authorization', 'Least privilege', 'Error handling'],
      evaluationCriteria: ['Security awareness', 'Accuracy', 'Completeness'],
      suggestedTimeSeconds: 180,
    },
    {
      questionText: `Explain how you choose appropriate data structures or algorithms when optimizing a slow operation in a ${role} workflow.`,
      category: 'Data structures and algorithms',
      topic: 'Complexity & Optimization',
      difficulty,
      expectedConcepts: ['Time/space complexity', 'Access patterns', 'Benchmarking'],
      evaluationCriteria: ['Conceptual understanding', 'Accuracy', 'Clarity'],
      suggestedTimeSeconds: 180,
    },
    {
      questionText: `How do you approach automated testing and code reviews to prevent regressions before deploying changes?`,
      category: 'Programming concepts',
      topic: 'Testing & Quality',
      difficulty,
      expectedConcepts: ['Unit vs integration tests', 'Edge cases', 'Review checklist'],
      evaluationCriteria: ['Practicality', 'Completeness', 'Clarity'],
      suggestedTimeSeconds: 180,
    },
    {
      questionText: `Tell me about a time you received critical feedback or disagreed with a teammate on a technical approach. How did you handle it?`,
      category: 'HR and behavioral questions',
      topic: 'Collaboration & Communication',
      difficulty,
      expectedConcepts: ['Active listening', 'Objective trade-offs', 'Constructive resolution'],
      evaluationCriteria: ['Communication clarity', 'Professionalism', 'Self-awareness'],
      suggestedTimeSeconds: 150,
    },
    {
      questionText: `In a ${interviewType}, how would you design a scalable solution for ${topics[4] || topics[0]} while keeping the implementation simple for your team?`,
      category: 'Scenario-based questions',
      topic: topics[4] || topics[0],
      difficulty,
      expectedConcepts: ['Requirements clarification', 'Incremental scaling', 'Maintainability'],
      evaluationCriteria: ['System thinking', 'Clarity', 'Pragmatism'],
      suggestedTimeSeconds: 210,
    },
  ];

  // Expand deterministically up to 20 questions if 15 or 20 are requested
  const expanded = [...pool];
  let idx = 0;
  while (expanded.length < config.totalQuestions) {
    const topic = topics[idx % topics.length];
    expanded.push({
      questionText: `Deep-dive question ${expanded.length + 1} for ${role} (${difficulty}): What edge cases and failure modes should be considered when implementing ${topic}?`,
      category: idx % 2 === 0 ? 'Technical knowledge' : 'Scenario-based questions',
      topic,
      difficulty,
      expectedConcepts: ['Edge cases', 'Error handling', 'Observability', 'Testing'],
      evaluationCriteria: ['Technical accuracy', 'Completeness', 'Clarity'],
      suggestedTimeSeconds: 180,
    });
    idx += 1;
  }

  return expanded.slice(0, config.totalQuestions);
}

/**
 * Generates structured interview questions from a local fallback bank
 * when Gemini AI is unavailable, misconfigured, or times out.
 */
export function generateFallbackQuestions(config) {
  return buildQuestionPool(config);
}
