import * as THREE from 'three';

// Each entry is one look at an hour of the day. Hours between entries are blended.
// "elevation" and "azimuth" aim the sun, in degrees.
const looks = [
  { hour: 6.5, zenith: 0x4a6aa8, middle: 0xcf9fae, horizon: 0xffc9a0, fog: 0xe0b3a4, cloud: 0xffb9a3, disc: 0xffb886,
    discPower: 7, light: 0xffc3a0, lightPower: 2.6, ambient: 0xb5b9e6, ambientPower: 1.25, elevation: 20, azimuth: 125,
    lamps: 0.55 },
  { hour: 9, zenith: 0x3f7fc4, middle: 0x8dbbe0, horizon: 0xd9e6ea, fog: 0xc6d8e2, cloud: 0xffffff, disc: 0xfff0d0,
    discPower: 8, light: 0xffecd0, lightPower: 2.4, ambient: 0xc6daf5, ambientPower: 0.6, elevation: 38, azimuth: 150,
    lamps: 0 },
  { hour: 12.5, zenith: 0x2f74c4, middle: 0x7db4e2, horizon: 0xcfe4ee, fog: 0xbfd7e4, cloud: 0xffffff, disc: 0xfff8e8,
    discPower: 9, light: 0xfff6e6, lightPower: 2.2, ambient: 0xcfe2fa, ambientPower: 0.5, elevation: 62, azimuth: 190,
    lamps: 0 },
  { hour: 16, zenith: 0x3f78bd, middle: 0x9fbfd8, horizon: 0xf0dcc0, fog: 0xd8cdbf, cloud: 0xfff3df, disc: 0xffe6b8,
    discPower: 8, light: 0xffe2b4, lightPower: 2.7, ambient: 0xc3d1ee, ambientPower: 0.65, elevation: 40, azimuth: 265,
    lamps: 0 },
  { hour: 18, zenith: 0x35508c, middle: 0xb77f96, horizon: 0xf6b183, fog: 0xe0a183, cloud: 0xffa577, disc: 0xffb070,
    discPower: 7, light: 0xffc48f, lightPower: 3.4, ambient: 0xa9b8ec, ambientPower: 1.15, elevation: 28, azimuth: 305,
    lamps: 0.7 },
];

const colorKeys = ['zenith', 'middle', 'horizon', 'fog', 'cloud', 'disc', 'light', 'ambient'];
const numberKeys = ['discPower', 'lightPower', 'ambientPower', 'elevation', 'azimuth', 'lamps'];

export function daylightAt(hour) {
  const clock = ((hour % 24) + 24) % 24;
  const evening = looks.at(-1).hour;
  // Evening lasts until sunrise, so nobody has to race in the dark.
  const time = clock < looks[0].hour ? evening : Math.min(clock, evening);
  const next = looks.findIndex((look) => look.hour >= time && look !== looks[0]);
  const from = looks[next - 1];
  const to = looks[next];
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
