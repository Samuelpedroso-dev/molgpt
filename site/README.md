# Synthra

Landing page and lab for the Synthra model. Vite, TypeScript, GSAP.

    npm install
    npm run dev       # local
    npm run build     # output in dist/, deploy anywhere static (Vercel works)

The name lives in `src/brand.ts`. The model engine in `src/engine/` is copied from the MolGPT repository
(`web/`), and the weights in `public/` are the ones from the repository root.

Protein structures are fetched in the visitor's browser from files.rcsb.org, using the PDB ids listed in
`src/bancada.ts`. Check each id and ligand code once before publishing.
