/** Curated external resources. Each URL returned HTTP 200 when checked on 2026-12-08. These are outbound links only; the site has no live integration with any of them. */
export interface Resource {
  name: string;
  url: string;
  description: string;
}

export interface ResourceCategory {
  id: string;
  title: string;
  description: string;
  resources: Resource[];
}

export const RESOURCES_CHECKED_ON = "2026-12-08";

export const resourceCategories: ResourceCategory[] = [
  {
    id: "institutions",
    title: "Research institutions",
    description: "Organisations dedicated to the study of complex systems.",
    resources: [
      { name: "Santa Fe Institute", url: "https://www.santafe.edu/", description: "Independent research institute for complexity science, founded in 1984." },
      { name: "New England Complex Systems Institute", url: "https://necsi.edu/", description: "Research and education institute for complex systems." },
      { name: "Complexity Science Hub", url: "https://www.csh.ac.at/", description: "Vienna-based research centre for complexity science." },
      { name: "Complex Systems Society", url: "https://www.cssociety.org/", description: "International scientific society and organiser of the Conference on Complex Systems." },
    ],
  },
  {
    id: "publications",
    title: "Scientific publications",
    description: "Open indexes and archives for finding and citing research.",
    resources: [
      { name: "OpenAlex", url: "https://openalex.org/", description: "Open catalogue of scholarly works, authors, institutions and concepts." },
      { name: "arXiv", url: "https://arxiv.org/", description: "Open-access preprint archive for physics, mathematics, computer science and related fields." },
      { name: "arXiv: Adaptation and Self-Organizing Systems", url: "https://arxiv.org/list/nlin.AO/recent", description: "Recent submissions in the nlin.AO category." },
      { name: "Semantic Scholar", url: "https://www.semanticscholar.org/", description: "Search engine for scientific literature with citation graphs." },
      { name: "Crossref", url: "https://www.crossref.org/", description: "DOI registration agency and open scholarly metadata." },
      { name: "PubMed", url: "https://pubmed.ncbi.nlm.nih.gov/", description: "Index of biomedical and life-science literature." },
    ],
  },
  {
    id: "education",
    title: "Educational platforms",
    description: "Courses and interactive explanations.",
    resources: [
      { name: "Complexity Explorer", url: "https://www.complexityexplorer.org/", description: "Online courses and tutorials from the Santa Fe Institute." },
      { name: "Complexity Explorables", url: "https://complexity-explorables.org/", description: "Interactive explorations of complex systems models." },
    ],
  },
  {
    id: "mathematical-tools",
    title: "Mathematical tools",
    description: "Software for analysis, numerics and network computation.",
    resources: [
      { name: "NetworkX", url: "https://networkx.org/", description: "Python package for creating and analysing networks." },
      { name: "SciPy", url: "https://scipy.org/", description: "Scientific computing library for Python, including ODE solvers." },
      { name: "The Julia Language", url: "https://julialang.org/", description: "Language for numerical computing, widely used for dynamical systems." },
      { name: "DifferentialEquations.jl", url: "https://github.com/SciML/DifferentialEquations.jl", description: "Julia suite for solving differential equations." },
      { name: "SageMath", url: "https://sagemath.org/", description: "Open-source mathematics software system." },
      { name: "Wolfram|Alpha", url: "https://www.wolframalpha.com/", description: "Computational knowledge engine." },
    ],
  },
  {
    id: "simulation-platforms",
    title: "Simulation platforms",
    description: "Environments for building and sharing models.",
    resources: [
      { name: "NetLogo", url: "https://ccl.northwestern.edu/netlogo/", description: "Programmable multi-agent modelling environment." },
      { name: "NetLogo Web", url: "https://www.netlogoweb.org/", description: "Browser version of NetLogo with its models library." },
      { name: "Wolfram Demonstrations Project", url: "https://demonstrations.wolfram.com/", description: "Collection of interactive demonstrations across the sciences." },
      { name: "Mesa", url: "https://mesa.readthedocs.io/", description: "Agent-based modelling framework in Python." },
      { name: "CoMSES Net", url: "https://www.comses.net/", description: "Network for computational modelling in the social and ecological sciences, with a model library." },
    ],
  },
  {
    id: "datasets",
    title: "Scientific datasets",
    description: "Open data for network and complexity research.",
    resources: [
      { name: "Wikidata", url: "https://www.wikidata.org/", description: "Free, collaboratively edited knowledge base." },
      { name: "Wikidata Query Service", url: "https://query.wikidata.org/", description: "SPARQL endpoint for Wikidata." },
      { name: "Stanford Large Network Dataset Collection", url: "https://snap.stanford.edu/data/", description: "SNAP collection of large network datasets." },
      { name: "Index of Complex Networks (ICON)", url: "https://icon.colorado.edu/", description: "Index of research-quality network datasets." },
      { name: "Network Repository", url: "https://networkrepository.com/", description: "Interactive repository of network data." },
      { name: "Our World in Data", url: "https://ourworldindata.org/", description: "Open data and research on global problems." },
    ],
  },
];
