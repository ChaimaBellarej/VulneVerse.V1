# Composants tiers

## Smart Home Dashboard — espace connecté

Le cadre de l'espace connecté de VulnVerse reprend des éléments du template Smart Home :
- layout en carte arrondie ;
- sidebar en dégradé, repliable ;
- topbar (recherche, alertes, réglages, compte) ;
- jetons de couleur (preset « purple ») ;
- cartes, pastilles et utilitaires CSS.

Ces éléments ont été adaptés de Next.js, React 19 et Tailwind CSS v4 vers Vite, React 18 et Tailwind CSS v3.

- **Source :** <https://themewagon.com/themes/smart-home/>
- **Auteur :** CodesCandy (<https://codescandy.com/>)
- **Distribution :** ThemeWagon (<https://themewagon.com>)
- **Images :** l'illustration `smart-home-reference.jpg` du template n'est pas utilisée.

```
MIT License

Copyright (c) 2025 Anita Parmar

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## Polices Geist et Geist Mono

- **Fournisseur :** Vercel.
- **Paquets npm :** `@fontsource-variable/geist` et `@fontsource-variable/geist-mono`.
- **Licence :** SIL Open Font License 1.1.

## Template Automark (landing page publique)

- **Source :** Automark, par Themefisher, distribué par ThemeWagon (https://themewagon.com/themes/automark/).
- **Licence :** MIT — Copyright (c) 2018 - Present, Themefisher.
- **Utilisation :** la composition, les styles (couleurs, typographies, boutons, sections), les décors SVG et les animations du template ont été adaptés en React dans `src/pages/Index.tsx`, `src/components/automark/` et `src/styles/automark.css`. Aucune image, vidéo, logo ou contenu du template n'est repris ; les captures du produit (`public/landing/`) sont des écrans de VulnVerse avec des données d'exemple.

```
The MIT License (MIT)

Copyright (c) 2018 - Present, Themefisher

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## GSAP

- **Paquet npm :** `gsap` (avec ScrollTrigger), utilisé pour les animations de la landing page.
- **Licence :** GSAP Standard "No Charge" License — https://gsap.com/standard-license.

## Polices Inter Tight et Urbanist

- **Paquets npm :** `@fontsource-variable/inter-tight` (The Inter Project Authors) et `@fontsource-variable/urbanist` (The Urbanist Project Authors).
- **Licence :** SIL Open Font License 1.1.
- **Utilisation :** landing page publique, pages de connexion et d’inscription ; les lettres « ulnVerse » du logo VulnVerse sont des tracés d’Urbanist ExtraBold.
