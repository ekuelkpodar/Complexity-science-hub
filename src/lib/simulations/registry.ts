/**
 * Simulation registry. Add a simulation by (1) implementing a pure engine in
 * src/lib/simulations, (2) adding a component in src/components/simulations,
 * (3) registering it in src/components/simulations/simulation-host.tsx and
 * (4) moving its entry here from `plannedSimulations` to `simulations`.
 */
export interface SimulationParameter {
  name: string;
  symbol?: string;
  description: string;
  range: string;
}

export interface SimulationEntry {
  slug: string;
  title: string;
  status: "implemented";
  summary: string;
  /** Plain-language explanation of the model. */
  explanation: string[];
  /** KaTeX source for the model's defining equations, if it has any. */
  equations: { label: string; tex: string }[];
  assumptions: string[];
  parameters: SimulationParameter[];
  limitations: string[];
  /** Editorial links to concept names; only names present in the dataset are shown. */
  relatedConceptNames: string[];
}

export interface PlannedSimulation {
  title: string;
  status: "planned";
  summary: string;
}

export const simulations: SimulationEntry[] = [
  {
    slug: "game-of-life",
    title: "Conway's Game of Life",
    status: "implemented",
    summary: "A two-state cellular automaton in which simple local rules produce gliders, oscillators and long-lived disorder.",
    explanation: [
      "Each cell of a square grid is alive or dead. All cells update at the same instant using only the states of their eight neighbours (the Moore neighbourhood).",
      "A live cell survives with two or three live neighbours; a dead cell becomes alive with exactly three. Nothing else is specified, yet the grid supports moving, repeating and self-sustaining structures.",
    ],
    equations: [
      {
        label: "Update rule (B3/S23), with n the number of live neighbours",
        tex: "s_{t+1}(x) = \\begin{cases} 1 & \\text{if } n = 3 \\\\ s_t(x) & \\text{if } n = 2 \\\\ 0 & \\text{otherwise} \\end{cases}",
      },
    ],
    assumptions: [
      "Time is discrete and every cell updates synchronously.",
      "The grid is finite (64 × 40 cells). The boundary is selectable: toroidal (edges wrap around) or fixed (cells beyond the edge are permanently dead).",
      "The rule is deterministic; the only randomness is in the optional random initial condition.",
    ],
    parameters: [
      { name: "Speed", description: "Generations computed per second.", range: "1 – 30" },
      { name: "Initial density", description: "Probability that a cell starts alive when randomising.", range: "5% – 60%" },
      { name: "Boundary", description: "Toroidal wrap-around or fixed dead border.", range: "wrap / fixed" },
    ],
    limitations: [
      "A finite grid cannot represent the unbounded plane of the original definition; patterns that reach an edge behave differently from the ideal case.",
      "It is an abstract automaton, not a model of any particular biological system.",
    ],
    relatedConceptNames: ["Cellular Automata", "Artificial Life", "Emergence", "Elementary Automata", "Self-Organization"],
  },
  {
    slug: "lorenz-attractor",
    title: "Lorenz attractor",
    status: "implemented",
    summary: "Three coupled ordinary differential equations whose trajectories never repeat and diverge from nearby starting points.",
    explanation: [
      "The Lorenz system is a three-variable simplification of thermal convection. For the classic parameter values its trajectories settle onto a butterfly-shaped set and wander around it without ever closing into a loop.",
      "Two trajectories that start almost together are drawn side by side. Their separation grows roughly exponentially until it is as large as the attractor itself, which is what sensitivity to initial conditions means in practice.",
    ],
    equations: [
      {
        label: "Lorenz equations",
        tex: "\\begin{aligned} \\dot{x} &= \\sigma (y - x) \\\\ \\dot{y} &= x(\\rho - z) - y \\\\ \\dot{z} &= xy - \\beta z \\end{aligned}",
      },
    ],
    assumptions: [
      "The equations are integrated numerically with a fixed-step fourth-order Runge–Kutta scheme (step 0.005, five steps per animation frame).",
      "Changing any parameter restarts both trajectories from their initial conditions.",
      "The display is an orthographic projection of the three-dimensional trajectory onto the screen; drag to rotate.",
    ],
    parameters: [
      { name: "Sigma", symbol: "\\sigma", description: "Prandtl number: ratio of momentum to thermal diffusivity.", range: "0 – 30 (classic 10)" },
      { name: "Rho", symbol: "\\rho", description: "Rayleigh number relative to its critical value: strength of the driving.", range: "0 – 60 (classic 28)" },
      { name: "Beta", symbol: "\\beta", description: "Geometric factor of the convection cell.", range: "0.1 – 6 (classic 8/3)" },
      { name: "Initial condition", description: "Starting point (x₀, y₀, z₀) of the first trajectory.", range: "−20 – 40" },
      { name: "Perturbation", description: "Offset added to x₀ for the second trajectory.", range: "10⁻⁸ – 10⁻¹" },
    ],
    limitations: [
      "Numerical integration of a chaotic system is itself sensitive to rounding; long trajectories are representative of the attractor, not exact solutions.",
      "The system is a severe truncation of fluid convection and should not be read as a weather model.",
    ],
    relatedConceptNames: ["Chaos Theory", "Deterministic Chaos", "Strange Attractors", "Lyapunov Exponents", "Nonlinear Dynamics", "Attractors"],
  },
  {
    slug: "boids",
    title: "Boids flocking model",
    status: "implemented",
    summary: "Agents that follow three local steering rules and form coherent flocks without a leader.",
    explanation: [
      "Each agent (a “boid”) sees only neighbours within an interaction radius and adjusts its velocity by three rules: steer away from neighbours that are too close (separation), match the average heading of neighbours (alignment) and steer toward their average position (cohesion).",
      "No agent knows about the flock as a whole. Setting a rule's weight to zero shows what each rule contributes to the collective pattern.",
    ],
    equations: [
      {
        label: "Velocity update for boid i",
        tex: "\\mathbf{v}_i \\leftarrow \\mathbf{v}_i + w_s\\,\\mathbf{s}_i + w_a\\,\\mathbf{a}_i + w_c\\,\\mathbf{c}_i",
      },
    ],
    assumptions: [
      "Agents move in a two-dimensional rectangle with wrap-around edges; distances are measured across the wrap.",
      "All agents are identical, perceive every neighbour within the radius in all directions, and move at a speed kept between fixed minimum and maximum values.",
      "Separation acts within 40% of the interaction radius. Speeds are limited to 40–120 pixels per second.",
    ],
    parameters: [
      { name: "Population", description: "Number of agents.", range: "10 – 400" },
      { name: "Interaction radius", description: "Distance within which neighbours are perceived.", range: "15 – 120 px" },
      { name: "Separation weight", symbol: "w_s", description: "Strength of short-range avoidance.", range: "0 – 3" },
      { name: "Alignment weight", symbol: "w_a", description: "Strength of heading matching.", range: "0 – 3" },
      { name: "Cohesion weight", symbol: "w_c", description: "Strength of attraction to the local centre.", range: "0 – 3" },
    ],
    limitations: [
      "The rules are a computer-graphics abstraction, not a calibrated model of any species.",
      "There are no obstacles, predators, blind angles or noise terms.",
    ],
    relatedConceptNames: ["Bird Flocking", "Swarm Intelligence", "Collective Behavior", "Collective Dynamics", "Agent-Based Modeling", "Self-Organization"],
  },
  {
    slug: "logistic-map",
    title: "Logistic map",
    status: "implemented",
    summary: "A one-line population model that moves from steady state through period doubling to chaos as one parameter increases.",
    explanation: [
      "The logistic map iterates a single quadratic function. For small growth rates the sequence settles on a fixed value; as the rate increases the long-run behaviour doubles its period repeatedly and then becomes chaotic, with periodic windows in between.",
      "The time series shows one orbit for the chosen growth rate. The bifurcation diagram shows the long-run values for every growth rate at once, with the current rate marked.",
    ],
    equations: [{ label: "Logistic map", tex: "x_{n+1} = r\\,x_n\\,(1 - x_n)" }],
    assumptions: [
      "Time is discrete (one generation per step) and the state is a single number between 0 and 1.",
      "The bifurcation diagram discards the first 300 iterations at each growth rate as transient and plots the next 200.",
      "The behaviour readout discards 4,000 iterations, then tests for periods up to 64; anything else is reported as chaotic or of higher period.",
    ],
    parameters: [
      { name: "Growth parameter", symbol: "r", description: "Controls the height of the parabola.", range: "0 – 4" },
      { name: "Initial value", symbol: "x_0", description: "Starting state of the orbit.", range: "0.01 – 0.99" },
      { name: "Second orbit offset", description: "Offset of a second orbit used to show divergence in the chaotic regime.", range: "10⁻⁶ – 10⁻²" },
    ],
    limitations: [
      "Real populations have age structure, noise and spatial extent that this map ignores.",
      "Floating-point arithmetic limits how long a chaotic orbit can be followed faithfully.",
    ],
    relatedConceptNames: ["Bifurcation Theory", "Chaos Theory", "Deterministic Chaos", "Population Dynamics", "Universality", "Nonlinear Dynamics"],
  },
  {
    slug: "network-contagion",
    title: "Network contagion (SIR)",
    status: "implemented",
    summary: "A susceptible–infected–recovered process spreading over a generated contact network.",
    explanation: [
      "Every node is susceptible, infected or recovered. At each time step an infected node transmits to each susceptible neighbour with a fixed probability and then recovers with another fixed probability. Recovered nodes take no further part.",
      "Whether an outbreak dies out or reaches much of the network depends on the transmission and recovery rates and on how the network is wired. Three generators are provided for comparison.",
    ],
    equations: [
      {
        label: "Per-step probability that a susceptible node with k infected neighbours becomes infected",
        tex: "P(S \\to I) = 1 - (1 - \\beta)^{k}, \\qquad P(I \\to R) = \\gamma",
      },
    ],
    assumptions: [
      "Time is discrete and all nodes update synchronously from the previous step's states.",
      "The network is static and undirected; every edge transmits with the same probability.",
      "Recovery confers permanent immunity (SIR, not SIS).",
      "The small-world generator rewires each edge with probability 0.1; the preferential-attachment generator adds round(mean degree / 2) links per new node.",
    ],
    parameters: [
      { name: "Network model", description: "Random (Erdős–Rényi), small-world (Watts–Strogatz) or preferential attachment (Barabási–Albert).", range: "3 generators" },
      { name: "Nodes", description: "Number of individuals.", range: "30 – 300" },
      { name: "Mean degree", description: "Average number of contacts per node (approximate target).", range: "2 – 10" },
      { name: "Transmission rate", symbol: "\\beta", description: "Probability of transmission along one edge per step.", range: "0 – 1" },
      { name: "Recovery rate", symbol: "\\gamma", description: "Probability that an infected node recovers per step.", range: "0.01 – 1" },
      { name: "Initial infections", description: "Number of randomly chosen infected nodes at the start.", range: "1 – 10" },
    ],
    limitations: [
      "Results vary between runs because both the network and the process are random; a single run is one sample.",
      "Networks of a few hundred nodes show strong finite-size effects. The model is illustrative and not suitable for forecasting real epidemics.",
    ],
    relatedConceptNames: ["Epidemic Spreading", "Contagion Models", "Disease Spread", "Diffusion Processes", "Random Graphs", "Small World Networks", "Complex Networks"],
  },
];

export const plannedSimulations: PlannedSimulation[] = [
  { title: "Kuramoto synchronization", status: "planned", summary: "Coupled phase oscillators and the onset of collective rhythm." },
  { title: "Predator–prey dynamics", status: "planned", summary: "Lotka–Volterra population oscillations." },
  { title: "Schelling segregation", status: "planned", summary: "Mild individual preferences producing large-scale sorting." },
  { title: "Reaction–diffusion", status: "planned", summary: "Turing-type pattern formation from two interacting fields." },
  { title: "Ising model", status: "planned", summary: "Spins on a lattice and a temperature-driven phase transition." },
  { title: "Sandpile criticality", status: "planned", summary: "Avalanches in the Bak–Tang–Wiesenfeld sandpile." },
  { title: "Watts–Strogatz networks", status: "planned", summary: "Rewiring a ring lattice into a small world." },
  { title: "Barabási–Albert networks", status: "planned", summary: "Growth with preferential attachment and heavy-tailed degrees." },
  { title: "Cascading infrastructure failures", status: "planned", summary: "Load redistribution after node failure in coupled networks." },
  { title: "Evolutionary game theory", status: "planned", summary: "Strategy dynamics in repeated games on populations." },
  { title: "Fitness landscapes", status: "planned", summary: "Adaptive walks on tunably rugged NK landscapes." },
  { title: "Percolation", status: "planned", summary: "The sudden appearance of a spanning cluster." },
  { title: "Diffusion of innovation", status: "planned", summary: "Threshold adoption spreading through a social network." },
  { title: "Artificial life", status: "planned", summary: "Open-ended digital evolution experiments." },
  { title: "Agent-based economic models", status: "planned", summary: "Markets built from interacting boundedly rational agents." },
];

export const getSimulation = (slug: string) => simulations.find((s) => s.slug === slug);
