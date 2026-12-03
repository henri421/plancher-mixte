/** Traits de la coupe, repris par la page, le SVG exporte et la note : valeurs en dur, le SVG doit tenir seul. */
const POLICE = "font-family: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;";
export const STYLES_TRACE = `
svg .dalle { fill: #e7eaee; stroke: #1a1a1a; stroke-width: 1.2; }
svg .nervure { fill: #f4f5f7; stroke: #1a1a1a; stroke-width: 0.8; }
svg .coupure { fill: #ffffff; stroke: #1a1a1a; stroke-width: 1; }
svg .profil rect { fill: #c9ced6; stroke: #1a1a1a; stroke-width: 1; }
svg .goujon { stroke: #1a1a1a; stroke-width: 2; }
svg .repere { stroke: #9a978f; stroke-width: 1; }
svg .comp rect { fill: #2f5d8a; fill-opacity: 0.3; stroke: #2f5d8a; stroke-width: 1; }
svg .trac rect { fill: #a8442a; fill-opacity: 0.25; stroke: #a8442a; stroke-width: 1; }
svg .elas-beton { fill: #2f5d8a; fill-opacity: 0.2; stroke: #2f5d8a; stroke-width: 1; }
svg .elas-acier { fill: #a8442a; fill-opacity: 0.2; stroke: #a8442a; stroke-width: 1; }
svg .axe { stroke: #a8442a; stroke-width: 1.2; stroke-dasharray: 5 3; }
svg .ligne-g { stroke: #6a6862; stroke-width: 1; stroke-dasharray: 2 2; }
svg line.cote { stroke: #6a6862; stroke-width: 0.8; }
svg text.cote { fill: #4a4842; font-size: 11px; ${POLICE} }
svg .etiquette { fill: #4a4842; font-size: 11px; ${POLICE} }
svg .axe-texte { fill: #a8442a; }
svg .titre-diag { fill: #6a6862; font-size: 11px; ${POLICE} }
`;
