# Testimonials

The homepage shows a row of vertical videos from `index.json`. While the list is empty, it shows placeholder cards marked "Placeholder" and an ask for clips. The first real entry replaces all placeholders.

To add a video:
1. Put the video here, for example `testimonials/aarav.mp4`. Use MP4 (H.264), 9:16, 720x1280 or less, under 15 MB, 15 to 60 seconds.
2. Put a cover image next to it, for example `testimonials/aarav.jpg` (9:16, same size). It shows before the video plays.
3. Add an entry to `index.json`:

```json
[
  {"src": "/testimonials/aarav.mp4", "poster": "/testimonials/aarav.jpg", "name": "Aarav Mehta", "role": "JEE 2027, Kota"}
]
```

Only use real students or teachers, with their permission to show the video.
