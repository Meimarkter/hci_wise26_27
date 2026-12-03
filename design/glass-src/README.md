# Rohbilder für den Glas-Look

Mit einer Bild-KI erzeugt. Daraus baut `python tools/glass-textures.py` die
Texturen in `public/ui/img/` (siehe Haupt-README, Abschnitt „Vision-Pro-Look“).
Neue Varianten einfach unter demselben Namen ablegen und das Skript laufen lassen.

Für alle Bilder gilt: kein Text im Bild, keine Logos. Hintergrund reinschwarz
(oder transparent, falls die KI das kann).

| Datei | Format |
|---|---|
| `sheen-card.webp` | Hochformat 4:5 |
| `sheen-wide.webp` | Panorama 4:1 |
| `map.webp` | 12:5 (1600 x 656) |
| `place-thai-lotus.webp` | quadratisch |
| `orb-m.webp`, `orb-t.webp` | quadratisch |
| `icon-ontime.webp` | quadratisch (App-Icon, daraus auch `public/favicon.png`) |

Achtung: Das Skript schneidet mit festen Pixelwerten zu (Glasplatte, Kugel- und
Icon-Mitte und -Radius, Route auf den Straßen). Bei einem neuen Bild diese Werte
in `tools/glass-textures.py` anpassen. Die Route steht dort als `ROUTE`
(Pixelpunkte auf `map.webp`); das Skript prüft sie selbst und bricht ab, wenn sie
neben den Straßen verläuft.

## Prompts

**sheen-card.webp**

```text
Abstract light reflection on a sheet of frosted glass, seen straight on, filling the whole frame. A soft diagonal specular highlight sweeps from the top-left corner and fades to nothing toward the bottom-right. Very fine frosted grain texture. Pure black background everywhere else. Only neutral white with a very faint cool blue tint. No objects, no text, no logo, no border, no vignette. Minimal, premium spatial-computing UI material. Portrait 4:5.
```

**sheen-wide.webp**

```text
Abstract soft light reflection on a wide strip of frosted glass, seen straight on. A gentle horizontal highlight band across the upper third, brightest slightly left of center, fading smoothly toward the edges and the bottom. Very fine frosted grain. Pure black background elsewhere. Neutral white with a faint cool blue tint. No objects, no text, no logo, no border. Wide panorama 4:1.
```

**map.webp**

```text
Top-down minimal city map in light mode, flat vector style like a modern navigation app by day. Light warm-grey city blocks, white streets, a few wider main roads, one small green park slightly right of center near the bottom, a thin light-blue canal near the top-left corner. Calm, low contrast, even lighting, no 3D perspective. No labels, no text, no icons, no pins, no route line, no compass, no logo. Wide 12:5 format.
```

**icon-ontime.webp**

```text
Round app icon in the style of Apple visionOS for a calendar assistant: a frosted white glass disc with a soft blue clock-and-calendar symbol floating slightly in front, subtle depth and a specular highlight. Centered on a pure black background, filling 80% of the frame. No text, no letters, no logos. Square 1:1.
```

**place-thai-lotus.webp**

```text
Photo of the entrance of a small, cozy Thai restaurant on a city street in the early evening, warm light glowing from the windows, a few potted plants and a small bench outside, slightly shallow depth of field. Realistic, inviting, natural colors. No readable signs, no text, no logos, no people facing the camera. Square 1:1.
```

**orb-m.webp** (für `orb-t.webp` „electric blue to violet“ durch „warm amber to coral“ ersetzen)

```text
A single glossy glass sphere floating on a pure black background, centered, filling about 80% of the frame. Inside, a soft glowing gradient from electric blue to violet, with a bright specular highlight at the top left and a subtle rim light. Minimal, premium 3D render. No text, no letters, no face, no logo, no ground shadow. Square 1:1.
```
