const polishedLabels: Record<string, string> = {
  "ddp1-w01-introduction": "Introduction to programming",
  "ddp1-w02-variables": "Variables, data types, and number systems",
  "ddp1-w03-control": "Control flow",
  "ddp1-w04-strings": "Strings",
  "ddp1-w05-text-files": "Text files and exception handling",
  "ddp1-w06-functions": "Functions, parameter passing, and type hints",
  "ddp1-w07-collections": "Lists, tuples, and mutability",
  "ddp1-w10-sets-dictionaries": "Sets, dictionaries, and randomness",
  "ddp1-w11-recursion": "Recursion",
  "ddp1-w12-oop-classes": "OOP classes and namespaces",
  "ddp1-w13-oop-design": "OOP design, modules, and GUI",
  "ddp1-w14-inheritance": "Inheritance, duck typing, and polymorphism",
  "ddp1-w15-advanced": "Binary files and exception handling",
  "ddp1-w15-functional": "Lambdas, iterators, generators, and decorators",
  "ddp1-w16-advanced-topics": "Advanced topics",
  "calc1-w01-real-number-system-and-functions": "Real numbers and functions",
  "calc1-w02-function-algebra-and-inverses": "Function algebra and inverse functions",
  "calc1-w02-limit-definitions-and-theorems": "Limit definitions and theorems",
  "calc1-w03-continuity-and-transcendental-limits":
    "Continuity and transcendental limits",
  "calc1-w04-infinite-limits-and-asymptotes": "Infinite limits and asymptotes",
  "calc1-w05-derivative-fundamentals": "Derivatives and differentiation rules",
  "calc1-w06-advanced-derivative-techniques": "Advanced derivative techniques",
  "calc1-w07-applications-of-derivatives": "Applications of derivatives",
  "calc1-w09-indefinite-integrals": "Indefinite integrals",
  "calc1-w10-integration-techniques-basic":
    "Substitution, integration by parts, and trigonometric integrals",
  "calc1-w11-integration-techniques-advanced":
    "Trigonometric substitution and partial fractions",
  "calc1-w12-definite-integrals": "Definite integrals and the fundamental theorem",
  "calc1-w13-integral-average-value-and-improper-integrals":
    "Average value and improper integrals",
  "calc1-w13-integral-applications-area-and-volume": "Area and volume of revolution",
  "calc1-w14-curve-length-and-surface-area": "Curve length and surfaces of revolution",
  "dm1-w01-propositional-logic": "Propositions, logical operators, and truth tables",
  "dm1-w02-propositional-logic-applications": "Applications of propositional logic",
  "dm1-w02-satisfiability-and-equivalence": "Satisfiability and logical equivalence",
  "dm1-w03-predicates-and-quantifiers": "Predicates and quantifiers",
  "dm1-w03-predicate-equivalence-and-translation":
    "Predicate equivalence, negation, and translation",
  "dm1-w04-nested-quantifiers": "Nested quantifiers and translation",
  "dm1-w05-rules-of-inference": "Rules of inference",
  "dm1-w06-direct-and-indirect-proofs": "Direct and indirect proof methods",
  "dm1-w07-proof-strategies":
    "Biconditional proofs, proof by cases, and counterexamples",
  "dm1-w09-sets": "Sets and set operations",
  "dm1-w10-sets-continued": "Sets continued",
  "dm1-w10-relations-and-functions": "Relations and functions",
  "dm1-w10-sequences-and-summations": "Sequences, recurrences, and summations",
  "dm1-w11-countability": "Countability of infinite sets",
  "dm1-w11-mathematical-induction": "Mathematical induction",
  "dm1-w12-induction-continuation-and-strong-induction": "Strong induction",
  "dm1-w13-basic-counting-rules": "Basic counting rules",
  "dm1-w13-pigeonhole-principle": "Pigeonhole principle",
  "dm1-w14-permutations-and-combinations": "Permutations and combinations",
  "dm1-w15-combinatorial-variants-and-binomial-coefficients":
    "Permutations, combinations, and binomial coefficients",
  "psd-w01-digital-systems-and-information": "Digital systems and information",
  "psd-w02-floating-point-numbers": "Floating-point numbers",
  "psd-w03-binary-logic-and-optimization":
    "Boolean algebra and logic circuit optimization",
  "psd-w04-karnaugh-maps-and-additional-gates": "Karnaugh maps and logic gates",
  "psd-w05-combinational-design-and-decoders":
    "Combinational circuit design and decoders",
  "psd-w06-encoding-selection-and-arithmetic":
    "Encoders, multiplexers, and binary arithmetic",
  "psd-w07-arithmetic-functions-and-review":
    "Binary adders, subtractors, and arithmetic circuits",
  "psd-w09-sequential-circuits-and-analysis":
    "Latches, flip-flops, and sequential circuit analysis",
  "psd-w10-sequential-analysis-and-design": "Sequential circuit design",
  "psd-w11-sequential-design-project": "Sequential circuit design project",
  "psd-w12-registers-and-register-transfers": "Registers and register transfers",
  "psd-w13-microoperations-shift-registers-and-counters":
    "Microoperations, shift registers, and counters",
  "psd-w14-counters-register-cells-and-buses":
    "Counters, register cells, and bus transfers",
  "psd-w15-memory-basics": "Memory basics",
};

export function polishedTopicLabel(id: string, originalTitle: string): string {
  return polishedLabels[id] ?? originalTitle;
}
