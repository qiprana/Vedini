# Kagga audio

Recital recordings from the Mankutimma slideshow, one folder per printed kagga number.

Each verse folder is `kagga_NNN/` and holds:

- `kagga_NNN.mp3`, the whole verse, stereo 44.1 kHz
- `kagga_NNN.png`, the card at 1920×1080

`lines.json` gives the Kannada for each line and the start, end, duration, and breath on that MP3. A player seeks to `start` and stops at `end`. Verses marked `review` have no line split; play the whole file. Some verses keep extra speech after line d in `after`.

`section/`, `credit-courtesy/`, and `credit-gundappa/` are the opening card and the two credit cards. They have no kagga number.

Numbers are the printed kagga numbers. This set is a thematic selection, so the folders are not a contiguous run from 1 to 945.
