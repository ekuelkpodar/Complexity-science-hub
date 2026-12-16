/**
 * Simulation registry. Add a simulation by (1) implementing a pure engine in
 * src/lib/simulations, (2) adding a component in src/components/simulations,
 * (3) registering it in src/components/simulations/simulation-host.tsx and
 * (4) adding an entry to `simulations` (and removing it from `plannedSimulations` if it was listed there).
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
  {
    slug: "kuramoto-synchronization",
    title: "Kuramoto synchronization",
    status: "implemented",
    summary: "Phase oscillators with different natural frequencies, coupled to their common rhythm, lock together once the coupling is strong enough.",
    explanation: [
      "Each oscillator is described only by a phase that advances at its own natural frequency. Every oscillator is pulled toward the population's mean phase with a strength proportional to the coupling K and to how coherent the population already is.",
      "The order parameter r measures coherence: 0 when phases are spread evenly round the circle, 1 when they coincide. For weak coupling r stays near 0 (apart from finite-size fluctuations). Above a critical coupling a locked group forms around the mean frequency and r grows, while oscillators with extreme natural frequencies keep drifting.",
    ],
    equations: [
      { label: "Kuramoto model in mean-field form", tex: "\\dot{\\theta}_i = \\omega_i + \\frac{K}{N}\\sum_{j=1}^{N} \\sin(\\theta_j - \\theta_i) = \\omega_i + K r \\sin(\\psi - \\theta_i)" },
      { label: "Order parameter", tex: "r\\,e^{i\\psi} = \\frac{1}{N}\\sum_{j=1}^{N} e^{i\\theta_j}" },
      { label: "Critical coupling for a unimodal frequency density g (infinite N)", tex: "K_c = \\frac{2}{\\pi g(0)} = 2\\sqrt{2/\\pi}\\,\\sigma \\ \\text{ for Gaussian } g" },
    ],
    assumptions: [
      "Coupling is all-to-all and identical for every pair; there is no network structure, delay or noise.",
      "Natural frequencies are drawn once from a Gaussian with mean 0 and the chosen standard deviation; initial phases are uniform on the circle.",
      "The equations are integrated with an explicit Euler step of 0.05 time units, two steps per animation frame.",
      "The plotted K_c is the infinite-population prediction; a finite population shows a smoothed transition with fluctuations.",
    ],
    parameters: [
      { name: "Coupling strength", symbol: "K", description: "Strength of the pull toward the mean phase.", range: "0 – 6" },
      { name: "Oscillators", symbol: "N", description: "Population size.", range: "10 – 500" },
      { name: "Frequency spread", symbol: "\\sigma", description: "Standard deviation of the natural frequencies.", range: "0.1 – 2" },
    ],
    limitations: [
      "Real oscillators (neurons, fireflies, generators) have amplitude dynamics, delays, noise and sparse coupling that the model omits.",
      "Euler integration with a fixed step is adequate for illustration but not for precise measurement of the transition.",
    ],
    relatedConceptNames: ["Kuramoto Model", "Synchronization", "Oscillator Networks", "Phase Transitions", "Collective Behavior", "Self-Organization"],
  },
  {
    slug: "predator-prey",
    title: "Predator–prey dynamics",
    status: "implemented",
    summary: "The Lotka–Volterra equations: prey grow, predators eat them, and both populations cycle without settling down.",
    explanation: [
      "Prey multiply in the absence of predators; predators die out in the absence of prey. Encounters, proportional to the product of the two populations, remove prey and add predators.",
      "Except at a single equilibrium, every starting point lies on a closed orbit: prey rise, predators follow, prey crash, predators crash, and the cycle repeats. The phase plane shows these orbits; the time series shows the lag between the two peaks.",
    ],
    equations: [
      { label: "Lotka–Volterra equations", tex: "\\begin{aligned} \\dot{x} &= \\alpha x - \\beta x y \\\\ \\dot{y} &= \\delta x y - \\gamma y \\end{aligned}" },
      { label: "Coexistence equilibrium and conserved quantity", tex: "(x^*, y^*) = \\left(\\tfrac{\\gamma}{\\delta}, \\tfrac{\\alpha}{\\beta}\\right), \\qquad V = \\delta x - \\gamma \\ln x + \\beta y - \\alpha \\ln y" },
    ],
    assumptions: [
      "Populations are continuous quantities in a well-mixed environment with no spatial structure, age structure or randomness.",
      "Prey grow exponentially without predators (no carrying capacity); predators have no other food.",
      "The equations are integrated with fourth-order Runge–Kutta, step 0.005, four steps per animation frame. Changing a rate keeps the current populations; changing an initial population restarts.",
    ],
    parameters: [
      { name: "Prey growth", symbol: "\\alpha", description: "Per-capita growth rate of prey without predators.", range: "0.1 – 3" },
      { name: "Predation", symbol: "\\beta", description: "Rate at which encounters remove prey.", range: "0.01 – 0.5" },
      { name: "Predator gain", symbol: "\\delta", description: "Rate at which encounters add predators.", range: "0.01 – 0.5" },
      { name: "Predator death", symbol: "\\gamma", description: "Per-capita death rate of predators without prey.", range: "0.1 – 3" },
      { name: "Initial populations", symbol: "x_0, y_0", description: "Starting prey and predator numbers.", range: "1 – 60, 1 – 40" },
    ],
    limitations: [
      "The neutral cycles are structurally unstable: almost any added realism (crowding, satiation, noise) changes them into damped or limit cycles.",
      "Real populations are whole numbers and can go extinct at low density; the continuous model never does.",
    ],
    relatedConceptNames: ["Lotka–Volterra Equations", "Population Dynamics", "Nonlinear Dynamics", "Ecology", "Phase Space"],
  },
  {
    slug: "schelling-segregation",
    title: "Schelling segregation",
    status: "implemented",
    summary: "Agents who only mind being in a small local minority sort themselves into large single-group regions.",
    explanation: [
      "Two groups of agents and some empty cells share a grid. An agent is unhappy when the share of its occupied neighbours that belong to its own group is below a threshold, and an unhappy agent moves to a random empty cell.",
      "Even when every agent would accept a mixed neighbourhood (thresholds well below one half), the repeated moves typically produce neighbourhoods far more uniform than anyone requires. The chart tracks the mean share of like neighbours, which starts near one half in a random arrangement.",
    ],
    equations: [
      { label: "Agent i is unhappy when, among its occupied Moore neighbours,", tex: "\\frac{\\#\\{\\text{same group}\\}}{\\#\\{\\text{occupied}\\}} < \\tau" },
    ],
    assumptions: [
      "The grid is 64 × 40 cells and wraps at the edges; each agent looks at its eight neighbours.",
      "The two groups are equal in size (to within one agent). Agents with no occupied neighbours are content.",
      "In each round every agent that is unhappy at the start of the round, in random order, moves to a uniformly random empty cell if it is still unhappy when its turn comes. Moving does not check whether the new cell is better.",
      "The run stops by itself when a round produces no moves.",
    ],
    parameters: [
      { name: "Similarity threshold", symbol: "\\tau", description: "Minimum acceptable share of like neighbours.", range: "0 – 100%" },
      { name: "Empty cells", description: "Share of the grid left vacant.", range: "2 – 50%" },
      { name: "Speed", description: "Rounds computed per second.", range: "1 – 20" },
    ],
    limitations: [
      "The model shows that segregation can arise from mild preferences; it does not show that observed segregation does arise that way. Housing markets, income, discrimination and institutions are absent.",
      "Random relocation is one of several movement rules in the literature; rules that move agents to the nearest satisfactory cell give different patterns.",
    ],
    relatedConceptNames: ["Schelling Segregation Model", "Agent-Based Modeling", "Emergence", "Self-Organization", "Tipping Points (Sociology)"],
  },
  {
    slug: "reaction-diffusion",
    title: "Reaction–diffusion (Gray–Scott)",
    status: "implemented",
    summary: "Two diffusing chemicals that react with each other form spots, stripes and labyrinths from an almost uniform start.",
    explanation: [
      "Chemical U is fed into the system and V is removed. Where they meet, V converts U into more V. Because U diffuses faster than V, local production of V is fed from a wider area than it inhibits, which can make a uniform state unstable.",
      "Small changes to the feed and kill rates switch the outcome between self-replicating spots, worm-like stripes, labyrinths, holes, travelling waves and simple decay back to the uniform state.",
    ],
    equations: [
      {
        label: "Gray–Scott model",
        tex: "\\begin{aligned} \\partial_t u &= D_u \\nabla^2 u - u v^2 + F(1 - u) \\\\ \\partial_t v &= D_v \\nabla^2 v + u v^2 - (F + k) v \\end{aligned}",
      },
    ],
    assumptions: [
      "The domain is a 160 × 100 grid that wraps at the edges. The Laplacian uses a 3 × 3 stencil (centre −1, edge neighbours 0.2, corners 0.05).",
      "Time steps by explicit Euler with Δt = 1; diffusion rates are fixed at D_u = 1 and D_v = 0.5 in grid units. Concentrations are clamped to [0, 1].",
      "The start is U = 1, V = 0 everywhere except a few square patches with U = 0.5, V = 0.25. Clicking adds further patches.",
    ],
    parameters: [
      { name: "Feed rate", symbol: "F", description: "Rate at which U is replenished.", range: "0.01 – 0.1" },
      { name: "Kill rate", symbol: "k", description: "Rate at which V is removed, in addition to F.", range: "0.04 – 0.07" },
      { name: "Steps per frame", description: "Integration steps computed for each displayed frame.", range: "1 – 30" },
    ],
    limitations: [
      "The Gray–Scott model is a stylised chemical scheme; it is not a model of any specific biological pattern.",
      "The coarse grid and explicit integration make pattern details depend on resolution and step size.",
    ],
    relatedConceptNames: ["Reaction–Diffusion Systems", "Turing Patterns", "Pattern Formation", "Morphogenesis", "Self-Organization"],
  },
  {
    slug: "ising-model",
    title: "Ising model",
    status: "implemented",
    summary: "Spins on a lattice that prefer to align with their neighbours order spontaneously below a critical temperature.",
    explanation: [
      "Each site carries a spin, up or down. Aligned neighbours lower the energy, so at low temperature the lattice orders into large regions of one orientation; at high temperature thermal fluctuations keep it disordered.",
      "Between the two lies a critical temperature where domains of all sizes appear. On the infinite square lattice Onsager's exact solution places it at T_c ≈ 2.269. A random start below T_c coarsens slowly; a start above it stays disordered.",
    ],
    equations: [
      { label: "Energy (J = 1, periodic boundaries)", tex: "H = -\\sum_{\\langle i j \\rangle} s_i s_j - h \\sum_i s_i, \\qquad s_i = \\pm 1" },
      { label: "Metropolis acceptance of a single spin flip", tex: "P(\\text{flip}) = \\min\\left(1, e^{-\\Delta E / T}\\right), \\qquad \\Delta E = 2 s_i \\Big(\\sum_{j \\sim i} s_j + h\\Big)" },
      { label: "Onsager's critical temperature", tex: "T_c = \\frac{2}{\\ln\\left(1 + \\sqrt{2}\\right)} \\approx 2.269" },
    ],
    assumptions: [
      "Square 80 × 80 lattice with periodic boundaries, nearest-neighbour coupling J = 1 and Boltzmann's constant set to 1.",
      "One sweep is 6,400 attempted flips at uniformly random sites using the Metropolis rule.",
      "Magnetisation and energy are instantaneous values, not equilibrium averages.",
    ],
    parameters: [
      { name: "Temperature", symbol: "T", description: "Heat-bath temperature.", range: "0.5 – 5" },
      { name: "External field", symbol: "h", description: "Uniform field favouring up (positive) or down (negative) spins.", range: "−1 – 1" },
      { name: "Speed", description: "Sweeps computed per second.", range: "1 – 60" },
      { name: "Initial state", description: "Random spins or all up.", range: "random / all up" },
    ],
    limitations: [
      "A finite lattice has no sharp transition, and single-spin Metropolis dynamics slow down dramatically near T_c (critical slowing down).",
      "The model is a minimal description of ferromagnetism; real magnets have long-range interactions, anisotropy and quantum effects.",
    ],
    relatedConceptNames: ["Ising Model", "Phase Transitions", "Critical Phenomena", "Universality", "Spin Glasses", "Critical Slowing Down"],
  },
  {
    slug: "sandpile",
    title: "Sandpile criticality",
    status: "implemented",
    summary: "Grains dropped one at a time on the Bak–Tang–Wiesenfeld sandpile trigger avalanches of every size.",
    explanation: [
      "Grains are added to random sites of a grid. A site holding four grains topples, passing one grain to each neighbour, which may make them topple in turn. Grains pushed off the edge are lost.",
      "Slow driving and fast relaxation push the pile into a state where the mean height stops changing and a single grain can trigger anything from no toppling to an avalanche that crosses the whole grid. The avalanche-size histogram on logarithmic axes is close to a straight line over a range of sizes, the signature of scale-free behaviour.",
    ],
    equations: [
      { label: "Toppling rule at a site with z_i ≥ 4", tex: "z_i \\to z_i - 4, \\qquad z_j \\to z_j + 1 \\ \\text{ for each of the four neighbours } j" },
    ],
    assumptions: [
      "Grid of 80 × 50 sites with open boundaries: grains toppled past the edge disappear.",
      "Each new grain is added only after the previous avalanche has fully relaxed (separation of time scales). The final configuration does not depend on the order of topplings.",
      "Avalanche size is the number of topplings caused by one grain. Sizes are histogrammed in powers-of-two bins over the most recent 20,000 avalanches.",
      "Reset fills every site with 0–3 grains at random (mean height 1.5). Driving then raises the mean height until it stops changing; from an empty table this takes several thousand grains, from the random fill fewer.",
    ],
    parameters: [
      { name: "Drop rate", description: "Grains added per second of animation.", range: "1 – 2,000" },
      { name: "Drop site", description: "Random site or always the centre.", range: "random / centre" },
    ],
    limitations: [
      "The size distribution of a finite grid is cut off at large sizes, and the exponent of the BTW model is known to be hard to pin down numerically.",
      "Real sand piles do not behave this way; the model is an abstract example of self-organized criticality, not a granular-physics model.",
    ],
    relatedConceptNames: ["Sandpile Model", "Self-Organized Criticality", "Criticality", "Power Laws", "Scale Invariance"],
  },
  {
    slug: "watts-strogatz",
    title: "Watts–Strogatz networks",
    status: "implemented",
    summary: "Rewiring a few edges of a ring lattice makes paths short while neighbourhoods stay clustered: a small world.",
    explanation: [
      "Start from a ring where every node is linked to its k/2 nearest neighbours on each side. Visit each edge once and, with probability p, move its far end to a random node. At p = 0 the network is a regular lattice; at p = 1 it is close to a random graph.",
      "A handful of rewired shortcuts collapses the average path length, because a shortcut serves every path that can use it, while the clustering coefficient, which depends on local triangles, barely changes. The chart reproduces this contrast across p on a logarithmic axis.",
    ],
    equations: [
      { label: "Local clustering coefficient of node i with degree k_i and e_i links among its neighbours", tex: "C_i = \\frac{2 e_i}{k_i (k_i - 1)}, \\qquad C = \\frac{1}{N}\\sum_i C_i" },
      { label: "Clustering of the unrewired ring lattice", tex: "C(0) = \\frac{3(k - 2)}{4(k - 1)}" },
      { label: "Average shortest path length", tex: "L = \\frac{1}{N(N-1)} \\sum_{i \\neq j} d_{ij}" },
    ],
    assumptions: [
      "Edges are considered in the original order: all distance-1 edges around the ring, then distance-2, and so on. Rewiring avoids self-loops and duplicate edges.",
      "Nodes of degree below 2 count as having clustering 0. If rewiring disconnects the network, L is averaged over connected pairs only, and the page says so.",
      "The chart averages three realisations per value of p; the animation shows a single realisation.",
    ],
    parameters: [
      { name: "Rewiring probability", symbol: "p", description: "Probability that each lattice edge is rewired.", range: "10⁻⁴ – 1 (log scale)" },
      { name: "Nodes", symbol: "N", description: "Size of the ring.", range: "20 – 200" },
      { name: "Neighbours per side", symbol: "k/2", description: "Links to each side in the starting lattice.", range: "1 – 5" },
      { name: "Speed", description: "Lattice edges considered per second.", range: "1 – 120" },
    ],
    limitations: [
      "The degree distribution stays narrow, unlike many real networks; the model explains short paths with high clustering, not hubs.",
      "With a few hundred nodes, the small-world range of p is narrower and noisier than in the original large-N study.",
    ],
    relatedConceptNames: ["Small World Networks", "Complex Networks", "Six Degrees of Separation", "Random Graphs", "Network Dynamics"],
  },
  {
    slug: "barabasi-albert",
    title: "Barabási–Albert networks",
    status: "implemented",
    summary: "A network that grows by preferential attachment develops hubs and a heavy-tailed degree distribution.",
    explanation: [
      "The network starts as a small complete graph. Each new node links to m existing nodes chosen with probability proportional to their current degree, so well-connected nodes keep gaining links: the rich get richer.",
      "The result is a few highly connected hubs and many nodes with the minimum degree. Switching to uniform attachment, where every existing node is equally likely, keeps growth but removes the preference, and the hubs largely disappear.",
    ],
    equations: [
      { label: "Probability that the new node links to node i", tex: "\\Pi(k_i) = \\frac{k_i}{\\sum_j k_j}" },
      { label: "Asymptotic degree distribution for large N", tex: "P(k) \\sim k^{-3}" },
    ],
    assumptions: [
      "The seed is a complete graph on m + 1 nodes. Each new node makes exactly m links to distinct existing nodes; there are no later rewirings or deletions.",
      "Preferential choice samples uniformly from a list of edge endpoints, which is exactly proportional to degree.",
      "The layout is an incremental force-directed layout for display only; positions carry no meaning.",
      "The log–log slope readout is a least-squares fit over degrees ≥ m of the raw histogram, a crude indicator.",
    ],
    parameters: [
      { name: "Links per new node", symbol: "m", description: "Edges added with each node.", range: "1 – 5" },
      { name: "Final size", description: "Number of nodes at which growth stops.", range: "50 – 400" },
      { name: "Attachment rule", description: "Preferential (∝ degree) or uniform.", range: "2 rules" },
      { name: "Speed", description: "Nodes added per second.", range: "1 – 30" },
    ],
    limitations: [
      "A few hundred nodes are far too few to measure a power-law exponent; the histogram only shows that the tail is much heavier than under uniform attachment.",
      "Real networks also involve node ageing, fitness differences, edge deletion and constraints that this model leaves out.",
    ],
    relatedConceptNames: ["Preferential Attachment", "Scale-Free Networks", "Degree Distribution", "Power Laws", "Complex Networks"],
  },
  {
    slug: "cascading-failures",
    title: "Cascading failures",
    status: "implemented",
    summary: "Load redistribution after a node fails: in the Motter–Lai model, one removal can overload others and bring down much of a network.",
    explanation: [
      "Each node carries a load equal to the number of shortest paths through it (its betweenness) and has a capacity a fixed margin above its initial load. When a node fails, shortest paths reroute, and some nodes may end up carrying more than their capacity.",
      "Overloaded nodes fail together at the next stage, which reroutes paths again. The cascade stops when no node is overloaded. Removing the most heavily loaded node typically does far more damage than removing a random one, and small tolerances can fragment the network. The second chart repeats the whole cascade for tolerances from 0 to 1 on the same network.",
    ],
    equations: [
      { label: "Capacity with tolerance α, from initial load L_i(0)", tex: "C_i = (1 + \\alpha)\\, L_i(0)" },
      { label: "Load: betweenness among working nodes, plus one", tex: "L_i = 1 + \\sum_{s < t} \\frac{\\sigma_{st}(i)}{\\sigma_{st}}" },
    ],
    assumptions: [
      "Every pair of working nodes exchanges one unit of flow along all its shortest paths equally (unweighted betweenness, Brandes' algorithm). One is added to every load so that leaves have positive capacity.",
      "Failed nodes are removed permanently together with their edges. All overloaded nodes fail simultaneously at each stage.",
      "Networks are generated by the same three generators as the contagion simulation, with mean degree about 4.",
    ],
    parameters: [
      { name: "Tolerance", symbol: "\\alpha", description: "Spare capacity as a fraction of initial load.", range: "0 – 1" },
      { name: "Initial failure", description: "Most loaded node or a random node.", range: "targeted / random" },
      { name: "Network model", description: "Erdős–Rényi, Watts–Strogatz or Barabási–Albert.", range: "3 generators" },
      { name: "Nodes", description: "Network size.", range: "40 – 200" },
    ],
    limitations: [
      "Real infrastructure flows follow physical laws (for example power flow), not shortest paths, and operators intervene. The model is a qualitative illustration.",
      "This is a single network; cascades between interdependent networks, a related line of research, are not modelled.",
    ],
    relatedConceptNames: ["Cascading Failures", "Critical Infrastructure", "Infrastructure Resilience", "Robustness", "Robust Yet Fragile", "Complex Networks"],
  },
  {
    slug: "evolutionary-games",
    title: "Evolutionary game theory: spatial Prisoner's Dilemma",
    status: "implemented",
    summary: "Cooperators and defectors on a lattice copy their most successful neighbour, and cooperation survives in shifting clusters.",
    explanation: [
      "Every cell is a cooperator or a defector. Each round, every cell plays a one-shot Prisoner's Dilemma with its eight neighbours and itself and adds up its payoffs. Then every cell adopts the strategy of the highest-scoring cell in its neighbourhood, itself included.",
      "In a well-mixed population defectors always win this game. On a lattice, clusters of cooperators earn enough from each other to resist invasion, and for intermediate temptation the two strategies coexist in endlessly changing patterns. A single defector in a sea of cooperators grows a symmetric, kaleidoscope-like pattern for 1.8 < b < 2.",
    ],
    equations: [
      { label: "Payoffs to the row player (weak Prisoner's Dilemma)", tex: "\\begin{array}{c|cc} & C & D \\\\ \\hline C & 1 & 0 \\\\ D & b & 0 \\end{array}" },
    ],
    assumptions: [
      "79 × 79 lattice with periodic boundaries; the neighbourhood is the eight surrounding cells plus the cell itself.",
      "Updating is synchronous and deterministic; a cell keeps its own strategy unless a neighbour scored strictly more.",
      "The only randomness is the initial arrangement.",
    ],
    parameters: [
      { name: "Temptation to defect", symbol: "b", description: "Payoff to a defector facing a cooperator.", range: "1 – 2.5" },
      { name: "Initial defectors", description: "Share of defectors in a random start.", range: "1 – 90%" },
      { name: "Speed", description: "Rounds computed per second.", range: "1 – 30" },
    ],
    limitations: [
      "Deterministic imitation of the best neighbour is one of many update rules; stochastic or asynchronous updating changes the patterns and can change the outcome.",
      "Agents have no memory, reputation or reciprocity; the model isolates the effect of spatial structure alone.",
    ],
    relatedConceptNames: ["Evolutionary Game Theory", "Spatial Games", "Evolution of Cooperation", "Game Theory", "Replicator Dynamics", "Evolutionary Dynamics"],
  },
  {
    slug: "nk-landscapes",
    title: "NK fitness landscapes",
    status: "implemented",
    summary: "Adaptive walks on Kauffman's NK landscapes, whose ruggedness is tuned by the number of interacting genes.",
    explanation: [
      "A genotype is a string of N binary genes. Each gene contributes to fitness through a random table that depends on its own state and on the states of K other genes. Fitness is the average contribution.",
      "With K = 0 the landscape is smooth and has a single peak that every uphill walk finds. As K grows the contributions conflict, local peaks multiply and become lower, and a walk that only accepts improving single mutations gets stuck on whichever peak is nearby. Every genotype is evaluated, so the number of local optima shown is exact.",
    ],
    equations: [
      { label: "NK fitness of genotype g", tex: "F(g) = \\frac{1}{N} \\sum_{i=1}^{N} f_i\\big(g_i, g_{i+1}, \\ldots, g_{i+K}\\big), \\qquad f_i \\sim U(0,1)" },
    ],
    assumptions: [
      "Each gene interacts with the K genes that follow it, wrapping around the end (adjacent neighbourhoods). Contribution tables are filled with independent uniform random numbers.",
      "An adaptive walk moves to a strictly fitter one-mutant neighbour, chosen at random or as the fittest, and stops at a genotype with no fitter neighbour. A new walk then starts from a random genotype.",
      "The plot places each genotype by its Hamming distance from the global peak, with horizontal jitter, and its fitness.",
    ],
    parameters: [
      { name: "Genes", symbol: "N", description: "Length of the genotype; there are 2^N genotypes.", range: "6 – 14" },
      { name: "Epistasis", symbol: "K", description: "Number of other genes each gene's contribution depends on.", range: "0 – N − 1" },
      { name: "Walk rule", description: "Random fitter neighbour or steepest ascent.", range: "2 rules" },
      { name: "Speed", description: "Mutations per second.", range: "1 – 40" },
    ],
    limitations: [
      "Real fitness landscapes are not random tables; the NK model is a tunable null model for ruggedness.",
      "Adaptive walks ignore population size, recombination, drift and neutral mutations, all of which change how populations explore landscapes.",
    ],
    relatedConceptNames: ["NK Fitness Landscapes", "Fitness Landscapes", "Adaptive Landscapes", "Evolvability", "Evolutionary Dynamics"],
  },
  {
    slug: "percolation",
    title: "Percolation",
    status: "implemented",
    summary: "Occupy random sites of a lattice one by one and watch a cluster suddenly connect one side to the other.",
    explanation: [
      "Each site of a square lattice is occupied with probability p. Occupied neighbours (up, down, left, right) belong to the same cluster. For small p clusters are small and isolated; near a threshold p_c they merge, and a cluster spanning the lattice appears.",
      "The share of sites in the largest cluster rises steeply around p_c. On a finite lattice the exact value at which a spanning cluster first appears varies from sample to sample around the infinite-lattice threshold.",
    ],
    equations: [
      { label: "Order parameter near the threshold (infinite lattice, 2D)", tex: "P_\\infty(p) \\propto (p - p_c)^{\\beta}, \\quad \\beta = \\tfrac{5}{36}, \\qquad p_c \\approx 0.592746" },
    ],
    assumptions: [
      "Site percolation on a 100 × 100 square lattice with nearest-neighbour connections and open (non-wrapping) edges.",
      "Sites are occupied one at a time in a fixed random order (the Newman–Ziff method), with clusters merged by union–find, so increasing p only adds sites to the same sample. Lowering p rebuilds the same sample up to the new value.",
      "A cluster spans when it touches both the top and the bottom row.",
    ],
    parameters: [
      { name: "Occupation probability", symbol: "p", description: "Share of occupied sites.", range: "0 – 1" },
      { name: "Fill rate", description: "Sites occupied per second while running.", range: "20 – 3,000" },
      { name: "Pause on spanning", description: "Stops the run when a spanning cluster first appears.", range: "on / off" },
    ],
    limitations: [
      "Finite size rounds off the transition; the critical exponent is not measurable at this size.",
      "Real porous media, epidemics or networks have correlated disorder and different geometries; the lattice model shows the generic mechanism only.",
    ],
    relatedConceptNames: ["Percolation", "Phase Transitions", "Critical Phenomena", "Universality", "Fractal Dimensions"],
  },
  {
    slug: "innovation-diffusion",
    title: "Diffusion of innovation",
    status: "implemented",
    summary: "People adopt once enough of their contacts have; a threshold model where a few early adopters may or may not start a cascade.",
    explanation: [
      "Each person on a social network has a personal threshold: the share of their contacts who must already have adopted before they adopt too. A few random people start as adopters and adoption is never reversed.",
      "Whether adoption stays local or sweeps the network depends sharply on thresholds and connectivity. People with many contacts need more adopting neighbours, so dense networks can resist cascades that sparse ones allow. The second chart repeats the process for a range of mean thresholds on the current network.",
    ],
    equations: [
      { label: "Person i adopts at step t + 1 when, with k_i contacts of whom a_i have adopted,", tex: "a_i \\ge 1 \\quad \\text{and} \\quad \\frac{a_i}{k_i} \\ge \\phi_i" },
    ],
    assumptions: [
      "Updating is synchronous from the previous step's states. A person needs at least one adopting contact, so a threshold of 0 does not mean spontaneous adoption.",
      "Thresholds are drawn from a normal distribution with the chosen mean and spread and clipped to [0, 1]. Isolated people never adopt.",
      "Networks come from the same three generators as the contagion simulation. The run stops when a step adds no adopters.",
      "The threshold chart averages six draws of seeds and thresholds per mean value.",
    ],
    parameters: [
      { name: "Mean threshold", symbol: "\\bar{\\phi}", description: "Average share of contacts needed to adopt.", range: "0 – 0.5" },
      { name: "Threshold spread", description: "Standard deviation of thresholds across people.", range: "0 – 0.3" },
      { name: "Initial adopters", description: "Randomly chosen people who start as adopters.", range: "1 – 20" },
      { name: "Network", description: "Model, size and target mean degree.", range: "3 generators, 30 – 300 people, degree 2 – 16" },
    ],
    limitations: [
      "Adoption depends only on the share of contacts, not on media, prices, product quality or individual circumstances.",
      "Results from a single network of a few hundred nodes vary strongly between runs; the model illustrates mechanisms, not adoption forecasts.",
    ],
    relatedConceptNames: ["Diffusion of Innovations", "Threshold Models", "Social Diffusion", "Information Cascades", "Tipping Points (Sociology)", "Complex Networks"],
  },
  {
    slug: "artificial-life",
    title: "Artificial life: evolving foragers",
    status: "implemented",
    summary: "Foragers with heritable speed and sensing compete for regrowing food, and the population's traits evolve under selection.",
    explanation: [
      "Each forager has two heritable traits: how fast it moves and how far it can sense food. It heads for the nearest food it can sense or otherwise wanders, gains energy by eating, and pays a running cost that rises steeply with speed and linearly with sensing range.",
      "A forager whose energy reaches a threshold splits in two, and the offspring's traits differ slightly from the parent's. Nothing in the code says which traits are best: the population's average traits drift toward values that pay off in the current environment, and they move again when the food supply is changed.",
    ],
    equations: [
      { label: "Energy cost per step for speed v and sensing radius ρ", tex: "c(v, \\rho) = 0.1 + 0.12\\,v^2 + 0.05\\,\\rho" },
      { label: "Offspring trait with mutation size μ and trait range R", tex: "x' = \\operatorname{clip}\\big(x + \\mu R\\,\\varepsilon\\big), \\qquad \\varepsilon \\sim \\mathcal{N}(0, 1)" },
    ],
    assumptions: [
      "World of 100 × 64 cells wrapping at the edges. A cell holds at most one food item; each empty cell regrows food with a fixed probability per step. Eating gives 6 energy units.",
      "Agents act in random order each step. Reproduction is asexual: at 20 energy units the forager halves its energy and gives the other half to its offspring. A forager dies when its energy falls to zero.",
      "Speed is limited to 0.2 – 3 cells per step and sensing to 0 – 8 cells. The population is capped at 700.",
    ],
    parameters: [
      { name: "Food regrowth", description: "Probability per step that an empty cell grows food.", range: "0.001 – 0.02" },
      { name: "Mutation size", symbol: "\\mu", description: "Standard deviation of trait changes as a share of each trait's range.", range: "0 – 20%" },
      { name: "Speed", description: "Simulation steps per second.", range: "5 – 120" },
    ],
    limitations: [
      "The traits and costs are invented for illustration and are not calibrated to any organism. With only two bounded traits, evolution settles near an optimum rather than producing open-ended novelty.",
      "There is no sex, no interaction between foragers other than competition for food, and no spatial structure in the environment beyond random regrowth.",
    ],
    relatedConceptNames: ["Artificial Life", "Agent-Based Modeling", "Evolution", "Evolutionary Dynamics", "Fitness Landscapes", "Emergence"],
  },
  {
    slug: "minority-game",
    title: "Agent-based market: the minority game",
    status: "implemented",
    summary: "Boundedly rational agents choose to buy or sell and win when they are in the minority; how well they coordinate depends on their memory.",
    explanation: [
      "An odd number of agents each choose one of two sides every round, and those on the less popular side win, as when it pays to sell while most others buy. Agents cannot see each other; they only know the last M winning sides.",
      "Each agent holds a few fixed rules of thumb that map recent history to an action and plays whichever has the best track record. The fluctuation of attendance, σ²/N, compared with the value 1 expected from coin-flipping agents, shows the collective outcome: herding (above 1) when memory is short relative to the number of agents, better-than-random coordination near α ≈ 0.3, and close to random behaviour when memory is long.",
    ],
    equations: [
      { label: "Attendance and winning side", tex: "A(t) = \\sum_{i=1}^{N} a_i(t), \\quad a_i \\in \\{-1, +1\\}, \\qquad \\text{winners: } a_i = -\\operatorname{sign} A(t)" },
      { label: "Control parameter and volatility", tex: "\\alpha = \\frac{2^M}{N}, \\qquad \\frac{\\sigma^2}{N} = \\frac{\\langle A^2 \\rangle - \\langle A \\rangle^2}{N}" },
    ],
    assumptions: [
      "Each of the S strategies of every agent is a fixed random table of 2^M actions. After each round every strategy that would have chosen the winning side gains one virtual point; agents play their best-scoring strategy and break ties at random.",
      "All agents see the same public history of the last M winning sides; there is no price, wealth or learning beyond strategy scores.",
      "The live σ²/N uses the most recent 500 rounds. The chart runs one game of 2,500 rounds per memory value and discards the first 500.",
    ],
    parameters: [
      { name: "Agents", symbol: "N", description: "Number of agents (always odd).", range: "51 – 501" },
      { name: "Memory", symbol: "M", description: "Number of past outcomes each strategy uses.", range: "1 – 12" },
      { name: "Strategies per agent", symbol: "S", description: "Rules of thumb held by each agent.", range: "2 – 6" },
      { name: "Speed", description: "Rounds played per second.", range: "1 – 400" },
    ],
    limitations: [
      "The minority game is a stylised model of competition for limited resources, not a model of any real market; it has no prices, no wealth and no trading mechanism.",
      "Results depend on the random strategy draw, and a single run per memory value gives a noisy curve.",
    ],
    relatedConceptNames: ["Minority Game", "Agent-Based Economics", "Bounded Rationality", "Complexity Economics", "Market Dynamics", "Santa Fe Artificial Stock Market"],
  },
];

/** Simulations registered for future implementation; all planned models are now implemented. */
export const plannedSimulations: PlannedSimulation[] = [];

export const getSimulation = (slug: string) => simulations.find((s) => s.slug === slug);
