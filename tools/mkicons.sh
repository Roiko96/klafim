#!/bin/bash
# מייצר את קובצי ה-PNG של הסמל ואת תמונת השיתוף מתוך public/icons/icon.svg. להריץ רק כשהסמל משתנה.
set -e
cd "$(dirname "$0")/../public/icons"
rsvg-convert -w 192 -h 192 icon.svg -o icon-192.png
rsvg-convert -w 512 -h 512 icon.svg -o icon-512.png
# אפל מעגלת פינות לבד, ולכן הסמל שלה והסמל ה"מסכתי" של אנדרואיד מקבלים רקע מלא
sed 's/rx="112"//' icon.svg > /tmp/klafim-full.svg
rsvg-convert -w 180 -h 180 /tmp/klafim-full.svg -o apple-touch-icon.png
sed -e 's/rx="112"//' -e 's/viewBox="0 0 512 512"/viewBox="-64 -64 640 640"/' -e 's/<rect width="512" height="512"/<rect x="-64" y="-64" width="640" height="640"/' icon.svg > /tmp/klafim-mask.svg
rsvg-convert -w 512 -h 512 /tmp/klafim-mask.svg -o icon-maskable-512.png
# תמונת שיתוף 1200x630: רקע האתר והסמל במרכז (בלי טקסט, כדי לא להיות תלויים בגופן עברי)
convert -size 1200x630 radial-gradient:'#4a2459'-'#1c0f22' /tmp/klafim-bg.png
rsvg-convert -w 420 -h 420 icon.svg -o /tmp/klafim-420.png
convert /tmp/klafim-bg.png /tmp/klafim-420.png -gravity center -composite -quality 86 og.jpg
ls -la
