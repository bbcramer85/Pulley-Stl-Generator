// Geometry is unit independent. Diameters refer to the belt's running line.
export function beltGeometry(driver, driven, centers, crossed) {
  const delta = (crossed ? driver + driven : driver - driven) / 2;
  const angle = Math.asin(delta / centers);
  const straight = Math.sqrt((centers-delta)*(centers+delta));
  const wrapA = Math.PI + 2*angle;
  const wrapB = crossed ? wrapA : Math.PI - 2*angle;
  return {
    straight, wrapA, wrapB,
    length: 2*straight + (driver*wrapA + driven*wrapB)/2,
  };
}

export const defaultBelt = {
  driver: 6, driven: 14, centers: 36, length: 108, extra: 0, rpm: 300,
  unit: "in", crossed: false, solve: "length",
};

export function validBelt(s) {
  return s && ["in","mm"].includes(s.unit) && ["length","centers"].includes(s.solve)
    && typeof s.crossed === "boolean"
    && ["driver","driven","length","centers","extra","rpm"].every(k =>
      Number.isFinite(s[k]) && s[k] <= 1e7 && (["extra","rpm"].includes(k) ? s[k] >= 0 : s[k] > 0));
}

// The path length increases monotonically with center distance. Half the
// finished length bounds the centers above, even for a crossed belt.
export function solveBelt(s) {
  if (!validBelt(s)) return { error: "Enter positive dimensions and a nonnegative allowance and RPM." };
  const { driver, driven, crossed, rpm } = s;
  const min = (driver + driven)/2;
  const at = c => beltGeometry(driver, driven, c, crossed);
  let centers = s.centers;
  if (s.solve === "centers") {
    if (s.length <= at(min).length) return { error: "This belt is too short for the pulleys to clear each other." };
    let lo = min, hi = s.length/2;
    for (let i=0; i<60; i++) {
      const mid = (lo+hi)/2;
      if (at(mid).length < s.length) lo = mid;
      else hi = mid;
    }
    centers = (lo+hi)/2;
  }
  if (centers <= min) return { error: "The pulleys touch or overlap. Increase the shaft center distance." };
  const geometry = at(centers);
  return { ...geometry, centers, cut: geometry.length + s.extra,
    drivenRpm: rpm * driver / driven, feetPerMinute: Math.PI * driver * rpm / 12 };
}

export function tapeMeasure(inches) {
  const ticks = Math.round(inches*16);
  const whole = Math.floor(ticks/16);
  let n = ticks%16, d = 16;
  if (!n) return whole + " in";
  while (n%2 === 0) { n /= 2; d /= 2; }
  return (whole ? whole + " " : "") + n + "/" + d + " in";
}
