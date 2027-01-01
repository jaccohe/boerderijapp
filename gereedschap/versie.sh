#!/bin/sh
# Schrijft sw.js met een nieuw versienummer: het aantal commits. Dat loopt op main altijd op, wat er ook is samengevoegd.
# Het nummer staat in sw.js zelf, want niet elke telefoon kijkt of een ingeladen bestand is gewijzigd.
set -e
v=$(git rev-list --count HEAD)
cat > sw.js <<EOF
/* Gemaakt door .github/workflows/versie.yml na elke samenvoeging. Niet zelf wijzigen; de code staat in sw-app.js. */
const VERSIE='$v';
importScripts('sw-app.js?v=$v');
EOF
echo "$v"
