import * as THREE from 'three';

// Each entry is one look at an hour of the day. Hours between entries are blended.
// "elevation" and "azimuth" aim the sun, or the moon after dark, in degrees.
const looks = [
  { hour: 0, zenith: 0x0a1230, middle: 0x1a2650, horizon: 0x34406e, fog: 0x232d52, cloud: 0x394674, disc: 0xdfe8ff,
    discPower: 2.2, light: 0x9db8ff, lightPower: 1.5, ambient: 0x7f95dc, ambientPower: 1.5, elevation: 42, azimuth: 40,
    lamps: 1, stars: 1 },
  { hour: 5, zenith: 0x141d45, middle: 0x35396b, horizon: 0x7a5f7e, fog: 0x4a4467, cloud: 0x5a5480, disc: 0xdfe8ff,
    discPower: 1.6, light: 0xa9b6f0, lightPower: 1.4, ambient: 0x8793d4, ambientPower: 1.45, elevation: 26, azimuth: 80,
    lamps: 1, stars: 0.6 },
  { hour: 6.5, zenith: 0x4a6aa8, middle: 0xcf9fae, horizon: 0xffc9a0, fog: 0xe0b3a4, cloud: 0xffb9a3, disc: 0xffb886,
    discPower: 7, light: 0xffc3a0, lightPower: 2.6, ambient: 0xb5b9e6, ambientPower: 1.25, elevation: 20, azimuth: 125,
    lamps: 0.55, stars: 0 },
  { hour: 9, zenith: 0x3f7fc4, middle: 0x8dbbe0, horizon: 0xd9e6ea, fog: 0xc6d8e2, cloud: 0xffffff, disc: 0xfff0d0,
    discPower: 8, light: 0xffecd0, lightPower: 2.4, ambient: 0xc6daf5, ambientPower: 0.6, elevation: 38, azimuth: 150,
    lamps: 0, stars: 0 },
  { hour: 12.5, zenith: 0x2f74c4, middle: 0x7db4e2, horizon: 0xcfe4ee, fog: 0xbfd7e4, cloud: 0xffffff, disc: 0xfff8e8,
    discPower: 9, light: 0xfff6e6, lightPower: 2.2, ambient: 0xcfe2fa, ambientPower: 0.5, elevation: 62, azimuth: 190,
    lamps: 0, stars: 0 },
  { hour: 16, zenith: 0x3f78bd, middle: 0x9fbfd8, horizon: 0xf0dcc0, fog: 0xd8cdbf, cloud: 0xfff3df, disc: 0xffe6b8,
    discPower: 8, light: 0xffe2b4, lightPower: 2.7, ambient: 0xc3d1ee, ambientPower: 0.65, elevation: 40, azimuth: 265,
    lamps: 0, stars: 0 },
  { hour: 18, zenith: 0x35508c, middle: 0xb77f96, horizon: 0xf6b183, fog: 0xe0a183, cloud: 0xffa577, disc: 0xffb070,
    discPower: 7, light: 0xffc48f, lightPower: 3.4, ambient: 0xa9b8ec, ambientPower: 1.15, elevation: 28, azimuth: 305,
    lamps: 0.7, stars: 0 },
  { hour: 19.5, zenith: 0x1f2a5c, middle: 0x6d4a7e, horizon: 0xd07a6c, fog: 0x7f5a75, cloud: 0xa9607f, disc: 0xff8a5c,
    discPower: 5, light: 0xd99cb0, lightPower: 1.9, ambient: 0x8f92d6, ambientPower: 1.4, elevation: 20, azimuth: 325,
    lamps: 1, stars: 0.35 },
  { hour: 21, zenith: 0x0a1230, middle: 0x1a2650, horizon: 0x34406e, fog: 0x232d52, cloud: 0x394674, disc: 0xdfe8ff,
    discPower: 2.2, light: 0x9db8ff, lightPower: 1.5, ambient: 0x7f95dc, ambientPower: 1.5, elevation: 36, azimuth: 370,
    lamps: 1, stars: 1 },
];

const colorKeys = ['zenith', 'middle', 'horizon', 'fog', 'cloud', 'disc', 'light', 'ambient'];
const numberKeys = ['discPower', 'lightPower', 'ambientPower', 'elevation', 'azimuth', 'lamps', 'stars'];

export function daylightAt(hour) {
  const time = ((hour % 24) + 24) % 24;
  const index = looks.findLastIndex((look) => look.hour <= time);
  const from = looks[index];
  // After the last entry the day wraps around to midnight, a full turn further on.
  const to = looks[index + 1] ?? { ...looks[0], hour: 24, azimuth: looks[0].azimuth + 360 };
  const blend = (time - from.hour) / (to.hour - from.hour);

  const daylight = {};
  for (const key of colorKeys) daylight[key] = new THREE.Color(from[key]).lerp(new THREE.Color(to[key]), blend);
  for (const key of numberKeys) daylight[key] = THREE.MathUtils.lerp(from[key], to[key], blend);
  const radians = THREE.MathUtils.degToRad;
  daylight.direction = new THREE.Vector3().setFromSphericalCoords(
    1, radians(90 - daylight.elevation), radians(daylight.azimuth));
  return daylight;
}

export function hourOf(date) {
  return date.getHours() + date.getMinutes() / 60;
}
