# Farfield

[Open Farfield](https://shricharanpadala.github.io/farfield/)

Follow Voyager 1 through interstellar space. Orbit the spacecraft, watch a simulated radio signal make the round trip, and discover which stars the light from a day in your life has already passed.

## What moves

The 3D view uses [NASA’s Voyager Probe B model](https://science.nasa.gov/3d-resources/voyager-probe-b/) by NASA / Michael D. Carbajal. A virtual camera travels with the probe. The high-gain antenna tracks Earth. The camera can move around Voyager independently of its attitude. The lighting is exposure-adjusted for visibility and the star field is illustrative.

The mission clock drives a local flight model. Distances are estimates, not live telemetry. The model starts from an approximate state on 26 December 2026. It uses solar gravity and [JPL’s approximate orbit for Earth](https://ssd.jpl.nasa.gov/planets/approx_pos.html). The reference Earth and Sun ranges are based on [Horizons data via Orbinauts](https://orbinauts.com/where-is-voyager-1-now/). Use [NASA’s mission figures](https://science.nasa.gov/specials/apps/voyager-vital-signs/table/) for comparison.

## Explore

* [Your light](https://shricharanpadala.github.io/farfield/#light) traces a light front from a date you choose. Star distances are approximate. The map compresses distance and arranges stars for readability.
* [Signal lab](https://shricharanpadala.github.io/farfield/#signal) accounts for the movement of the spacecraft and Earth during a radio round trip. The message stays in your browser. No transmission is made.
* [Live Earth](https://shricharanpadala.github.io/farfield/#live) uses NASA’s International Space Station camera. Voyager’s cameras were turned off in 1990. Only the viewing page requests the external video player.

## Running locally

Serve the repository root with a static HTTP server. No API key, account or build step is required.

This independent educational project is not affiliated with NASA or JPL.
