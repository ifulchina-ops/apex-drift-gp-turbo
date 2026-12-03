// The four cars of Apex Drift GP Turbo plus garage tuning options.
// Stats are arcade units: topSpeed in px/s, accel in px/s^2, grip is a
// lateral-grip multiplier, brake a braking multiplier, drift scales how
// willingly the rear steps out under the handbrake.

export const CARS = [
  {
    id: 'falcon', name: 'Falcon GT', kind: 'coupe', desc: 'Balanced coupe. Forgiving, honest, quick everywhere.',
    topSpeed: 336, accel: 210, grip: 1.0, brake: 1.0, drift: 1.0, yaw: 1.0,
    paints: ['#e2483d', '#2f7fe0', '#f2b134', '#39b06b', '#e8e8ec'],
  },
  {
    id: 'wasp', name: 'Wasp Formula', kind: 'formula', desc: 'Open-wheeler. Fastest top speed, twitchy on the limit.',
    topSpeed: 362, accel: 232, grip: 0.92, brake: 1.12, drift: 0.8, yaw: 1.18,
    paints: ['#ffd23e', '#e2483d', '#7c4dff', '#20c4b2', '#22262e'],
  },
  {
    id: 'badger', name: 'Badger Rally', kind: 'hatch', desc: 'Grippy rally hatch. Brakes latest, shrugs off rain and snow.',
    topSpeed: 318, accel: 198, grip: 1.14, brake: 1.06, drift: 1.15, yaw: 0.94,
    paints: ['#39b06b', '#f2f2f2', '#2f7fe0', '#ff7a3d', '#8d6e63'],
  },
  {
    id: 'viper', name: 'Viper EV', kind: 'ev', desc: 'Electric missile. Instant torque and the strongest boost, heavy in corners.',
    topSpeed: 348, accel: 258, grip: 0.96, brake: 0.96, drift: 0.9, yaw: 0.9,
    paints: ['#20c4b2', '#e8e8ec', '#e2483d', '#ffd23e', '#5b8def'],
  },
];

export const COMPOUNDS = {
  soft: { id: 'soft', name: 'Soft tyres', grip: 1.08, wear: 1.65, desc: 'More grip, wears fast. Pit stops matter.' },
  hard: { id: 'hard', name: 'Hard tyres', grip: 0.96, wear: 0.55, desc: 'Less grip, lasts the whole race.' },
};

export const GEARING = {
  short: { id: 'short', name: 'Short gearing', accel: 1.12, top: 0.95, desc: 'Punches out of corners, gives up top speed.' },
  long: { id: 'long', name: 'Long gearing', accel: 0.94, top: 1.07, desc: 'Slower launch, faster down the straights.' },
};

export function tunedStats(carDef, tune) {
  const compound = COMPOUNDS[tune?.compound ?? 'soft'];
  const gearing = GEARING[tune?.gearing ?? 'short'];
  return {
    topSpeed: carDef.topSpeed * gearing.top,
    accel: carDef.accel * gearing.accel,
    grip: carDef.grip * compound.grip,
    brake: carDef.brake,
    drift: carDef.drift,
    yaw: carDef.yaw,
    wearRate: compound.wear,
    boostPower: carDef.id === 'viper' ? 1.3 : 1.0,
  };
}

export function statBars(carDef) {
  return [
    ['Speed', carDef.topSpeed / 380],
    ['Accel', carDef.accel / 270],
    ['Grip', carDef.grip / 1.25],
    ['Brake', carDef.brake / 1.25],
    ['Drift', carDef.drift / 1.3],
  ];
}
