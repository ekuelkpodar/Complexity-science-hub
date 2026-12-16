/**
 * Learning paths are editorial reading orders over concepts that exist in the
 * workbook. They are suggestions, not formal prerequisites, and add no
 * scientific claims beyond grouping and ordering concept names.
 */
export type Stage = "beginner" | "intermediate" | "advanced";

export interface LearningPath {
  slug: string;
  title: string;
  summary: string;
  stages: Record<Stage, string[]>;
  simulationSlugs: string[];
}

export const STAGES: { key: Stage; label: string }[] = [
  { key: "beginner", label: "Beginner" },
  { key: "intermediate", label: "Intermediate" },
  { key: "advanced", label: "Advanced" },
];

export const learningPaths: LearningPath[] = [
  {
    slug: "introduction-to-complex-systems",
    title: "Introduction to Complex Systems",
    summary: "A first pass through the vocabulary of the field: what makes a system complex and which ideas recur across disciplines.",
    stages: {
      beginner: ["Complexity Theory", "Emergence", "Self-Organization", "Feedback Loops", "Adaptation"],
      intermediate: ["Complex Adaptive Systems", "Nonlinear Dynamics", "Complex Networks", "Phase Transitions", "Scaling Laws"],
      advanced: ["Self-Organized Criticality", "Edge of Chaos", "Effective Complexity", "Causal Emergence", "Universality"],
    },
    simulationSlugs: ["game-of-life", "boids", "logistic-map", "sandpile", "ising-model"],
  },
  {
    slug: "network-science",
    title: "Network Science",
    summary: "From graphs and random networks to community structure, spreading processes and networks beyond pairwise links.",
    stages: {
      beginner: ["Graph Theory Foundations", "Random Graphs", "Complex Networks", "Small World Networks", "Scale-Free Networks"],
      intermediate: ["Preferential Attachment", "Community Detection", "Modularity", "Epidemic Spreading", "Cascading Failures", "Network Motifs"],
      advanced: ["Multiplex Networks", "Temporal Networks", "Higher-Order Networks", "Stochastic Block Models", "Controllability", "Error and Attack Tolerance"],
    },
    simulationSlugs: ["network-contagion", "watts-strogatz", "barabasi-albert", "percolation", "cascading-failures"],
  },
  {
    slug: "dynamical-systems-and-chaos",
    title: "Dynamical Systems and Chaos",
    summary: "How systems change in time: stability, bifurcations, attractors, chaos and methods for learning dynamics from data.",
    stages: {
      beginner: ["Nonlinear Dynamics", "Stability Theory", "Attractors", "Chaos Theory"],
      intermediate: ["Bifurcation Theory", "Deterministic Chaos", "Strange Attractors", "Lyapunov Exponents", "Synchronization"],
      advanced: ["Delay Embedding", "Chaos Control", "Koopman Operator Theory", "Sparse Identification of Nonlinear Dynamics", "Reservoir Computing", "Critical Transitions"],
    },
    simulationSlugs: ["lorenz-attractor", "logistic-map", "kuramoto-synchronization", "predator-prey"],
  },
  {
    slug: "cybernetics-and-control-theory",
    title: "Cybernetics and Control Theory",
    summary: "Regulation, feedback and the study of systems that steer themselves, through to second-order cybernetics.",
    stages: {
      beginner: ["Cybernetics", "Feedback Loops", "Homeostasis"],
      intermediate: ["Law of Requisite Variety", "Good Regulator Theorem", "Ultrastability", "Network Control", "Observability"],
      advanced: ["Second-Order Cybernetics", "Autopoiesis", "Conversation Theory", "Management Cybernetics", "Viable Systems Theory"],
    },
    simulationSlugs: [],
  },
  {
    slug: "systems-thinking",
    title: "Systems Thinking",
    summary: "Whole-system reasoning for messy, real-world problems: stocks and flows, hierarchy, leverage and intervention.",
    stages: {
      beginner: ["Systems Theory", "General Systems Theory", "Feedback Loops", "Systems Dynamics"],
      intermediate: ["Leverage Points", "Hierarchy Theory", "Soft Systems Methodology", "Wicked Problems"],
      advanced: ["Learning Organization", "Cynefin Framework", "Panarchy", "Socio-Ecological Systems"],
    },
    simulationSlugs: [],
  },
  {
    slug: "computational-complexity",
    title: "Computational Complexity",
    summary: "Computation as a lens on complexity: automata, agent-based models, evolutionary algorithms and the limits of prediction.",
    stages: {
      beginner: ["Cellular Automata", "Agent-Based Modeling", "Monte Carlo Methods", "Computational Complexity"],
      intermediate: ["Elementary Automata", "Genetic Algorithms", "Evolutionary Computation", "Artificial Life", "Multi-Agent Systems"],
      advanced: ["Algorithmic Complexity", "Kolmogorov Complexity", "Computational Irreducibility", "Undecidability", "Rule 110 Universality"],
    },
    simulationSlugs: ["game-of-life", "boids", "artificial-life", "ising-model"],
  },
  {
    slug: "biological-complexity",
    title: "Biological Complexity",
    summary: "Living systems across scales: cells, development, ecosystems, evolution and the origin of life.",
    stages: {
      beginner: ["Systems Biology", "Ecology", "Population Dynamics", "Evolution"],
      intermediate: ["Gene Regulatory Networks", "Morphogenesis", "Food Webs", "Coevolution", "Evolutionary Dynamics"],
      advanced: ["NK Fitness Landscapes", "Hypercycles", "Major Transitions in Evolution", "Evolvability", "Criticality in the Brain", "Assembly Theory"],
    },
    simulationSlugs: ["logistic-map", "game-of-life", "predator-prey", "reaction-diffusion", "nk-landscapes", "evolutionary-games", "artificial-life"],
  },
  {
    slug: "social-and-economic-complexity",
    title: "Social and Economic Complexity",
    summary: "Societies and markets as interacting, adapting populations: influence, cooperation, path dependence and systemic risk.",
    stages: {
      beginner: ["Social Network Analysis", "Collective Behavior", "Bounded Rationality", "Market Dynamics"],
      intermediate: ["Opinion Dynamics", "Threshold Models", "Path Dependence", "Increasing Returns", "Complexity Economics", "Evolution of Cooperation"],
      advanced: ["Agent-Based Economics", "Economic Complexity Index", "Financial Instability Hypothesis", "Cliodynamics", "Systemic Risk"],
    },
    simulationSlugs: ["network-contagion", "schelling-segregation", "innovation-diffusion", "evolutionary-games", "minority-game"],
  },
  {
    slug: "collective-intelligence",
    title: "Collective Intelligence",
    summary: "How groups — insects, birds, people and human–machine teams — process information and decide together.",
    stages: {
      beginner: ["Collective Intelligence", "Wisdom of Crowds", "Swarm Intelligence"],
      intermediate: ["Ant Colonies", "Bird Flocking", "Stigmergy", "Prediction Markets", "Crowdsourcing"],
      advanced: ["Collective Computation", "Distributed Cognition", "Hybrid Intelligence", "Human-AI Systems"],
    },
    simulationSlugs: ["boids", "minority-game"],
  },
  {
    slug: "complex-systems-and-artificial-intelligence",
    title: "Complex Systems and Artificial Intelligence",
    summary: "Where learning machines meet complexity science: networks that learn, evolve and show emergent behaviour.",
    stages: {
      beginner: ["Artificial Intelligence", "Neural Networks", "Learning Systems"],
      intermediate: ["Hopfield Networks", "Graph Neural Networks", "Evolutionary AI", "Neuroevolution", "Multi-Agent AI"],
      advanced: ["Emergence in AI", "Neural Scaling Laws", "Neural Cellular Automata", "Free Energy Principle", "Information Bottleneck", "Reservoir Computing"],
    },
    simulationSlugs: ["game-of-life"],
  },
  {
    slug: "infrastructure-resilience",
    title: "Infrastructure Resilience",
    summary: "Why coupled technical systems fail and how they are designed and operated to absorb shocks.",
    stages: {
      beginner: ["Critical Infrastructure", "Resilience", "Robustness", "Infrastructure Networks"],
      intermediate: ["Cascading Failures", "Interdependent Systems", "Infrastructure Resilience", "Power Grids", "Systemic Risk"],
      advanced: ["Normal Accidents", "Resilience Engineering", "Highly Optimized Tolerance", "Robust Yet Fragile", "Antifragility"],
    },
    simulationSlugs: ["network-contagion", "cascading-failures", "percolation"],
  },
];

export const getLearningPath = (slug: string) => learningPaths.find((p) => p.slug === slug);
