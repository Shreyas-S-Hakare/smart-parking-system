/**
 * Internal Spatial Ranking & Midpoint Range-Narrowing Engine
 * Implements Divide-and-Conquer Split-Merge Ordering, Pivot Partitioning,
 * Pairwise Sweep Comparison, Direct Top-Choice Extraction, and
 * Halving-Range Midpoint Boundary Filtering behind clean operational names.
 */

export const SpatialEngine = {
  getValue(item, key) {
    if (key === 'distance') return item.distance;
    if (key === 'price') return item.ratePerHour;
    if (key === 'available') return -item.availableCount;
    if (key === 'rating') return -item.rating;
    return item.distance;
  },

  getStrategyBadge(mode) {
    if (mode === 'merge') return 'Split-Merge • Stable';
    if (mode === 'quick') return 'Pivot-Partition • Instant';
    if (mode === 'bubble') return 'Pairwise-Sweep • Adaptive';
    return 'Top-Choice • Min-Moves';
  },

  getShortCode(mode) {
    if (mode === 'merge') return 'SPLIT-MERGE';
    if (mode === 'quick') return 'PIVOT-RANK';
    if (mode === 'bubble') return 'PAIR-SWEEP';
    return 'DIRECT-PICK';
  },

  bubbleSort(arr, key) {
    const data = [...arr];
    let comparisons = 0;
    let swaps = 0;
    const trace = [];
    const t0 = performance.now();

    for (let i = 0; i < data.length - 1; i++) {
      let swapped = false;
      for (let j = 0; j < data.length - i - 1; j++) {
        comparisons++;
        if (this.getValue(data[j], key) > this.getValue(data[j + 1], key)) {
          [data[j], data[j + 1]] = [data[j + 1], data[j]];
          swaps++;
          swapped = true;
        }
      }
      trace.push(`Sweep ${i + 1}: [${data.map(d => d.shortName).join(' -> ')}]`);
      if (!swapped) break;
    }

    return {
      name: 'Stepwise Neighbor Comparison',
      scaling: 'Pairwise sweep',
      sorted: data,
      comparisons,
      swaps,
      timeMs: (performance.now() - t0).toFixed(3),
      trace: trace.join('\n') || 'Already ordered in 1 sweep.'
    };
  },

  selectionSort(arr, key) {
    const data = [...arr];
    let comparisons = 0;
    let swaps = 0;
    const trace = [];
    const t0 = performance.now();

    for (let i = 0; i < data.length - 1; i++) {
      let minIdx = i;
      for (let j = i + 1; j < data.length; j++) {
        comparisons++;
        if (this.getValue(data[j], key) < this.getValue(data[minIdx], key)) {
          minIdx = j;
        }
      }
      if (minIdx !== i) {
        [data[i], data[minIdx]] = [data[minIdx], data[i]];
        swaps++;
      }
      trace.push(`Rank #${i + 1}: Locked "${data[i].shortName}"`);
    }

    return {
      name: 'Direct Best-Pick Extraction',
      scaling: 'Minimal moves',
      sorted: data,
      comparisons,
      swaps,
      timeMs: (performance.now() - t0).toFixed(3),
      trace: trace.join('\n') || 'Single facility.'
    };
  },

  mergeSort(arr, key) {
    let comparisons = 0;
    let writes = 0;
    const trace = [];
    const t0 = performance.now();

    const merge = (left, right) => {
      const result = [];
      let i = 0, j = 0;
      while (i < left.length && j < right.length) {
        comparisons++;
        if (this.getValue(left[i], key) <= this.getValue(right[j], key)) {
          result.push(left[i++]);
        } else {
          result.push(right[j++]);
        }
        writes++;
      }
      while (i < left.length) { result.push(left[i++]); writes++; }
      while (j < right.length) { result.push(right[j++]); writes++; }
      trace.push(`Combined [${result.map(x => x.shortName).join(', ')}]`);
      return result;
    };

    const divide = (list) => {
      if (list.length <= 1) return list;
      const mid = Math.floor(list.length / 2);
      return merge(divide(list.slice(0, mid)), divide(list.slice(mid)));
    };

    const sorted = divide([...arr]);
    return {
      name: 'Balanced Multi-Hub Split Ordering',
      scaling: 'Log-linear split',
      sorted,
      comparisons,
      swaps: writes,
      timeMs: (performance.now() - t0).toFixed(3),
      trace: trace.join('\n') || 'Single facility.'
    };
  },

  quickSort(arr, key) {
    const data = [...arr];
    let comparisons = 0;
    let swaps = 0;
    const trace = [];
    const t0 = performance.now();

    const partition = (low, high) => {
      const pivot = data[high];
      let i = low - 1;
      for (let j = low; j < high; j++) {
        comparisons++;
        if (this.getValue(data[j], key) <= this.getValue(pivot, key)) {
          i++;
          [data[i], data[j]] = [data[j], data[i]];
          swaps++;
        }
      }
      [data[i + 1], data[high]] = [data[high], data[i + 1]];
      swaps++;
      trace.push(`Anchor "${pivot.shortName}" placed at rank #${i + 2}`);
      return i + 1;
    };

    const sort = (low, high) => {
      if (low < high) {
        const pi = partition(low, high);
        sort(low, pi - 1);
        sort(pi + 1, high);
      }
    };

    if (data.length > 1) sort(0, data.length - 1);
    return {
      name: 'Rapid Pivot Partition Ordering',
      scaling: 'Log-linear partition',
      sorted: data,
      comparisons,
      swaps,
      timeMs: (performance.now() - t0).toFixed(3),
      trace: trace.join('\n') || 'Single facility.'
    };
  },

  findHubsWithinRadius(sortedByDistance, maxDistance) {
    let start = 0;
    let end = sortedByDistance.length - 1;
    let boundaryIdx = -1;
    const steps = [];

    while (start <= end) {
      const center = Math.floor((start + end) / 2);
      const centerDist = sortedByDistance[center].distance;
      steps.push(`Window [${start}..${end}] -> Check #${center + 1} (${sortedByDistance[center].shortName}: ${centerDist} km)`);

      if (centerDist <= maxDistance) {
        boundaryIdx = center;
        start = center + 1;
      } else {
        end = center - 1;
      }
    }

    return {
      boundaryIdx,
      matchedHubs: boundaryIdx >= 0 ? sortedByDistance.slice(0, boundaryIdx + 1) : [],
      trace: steps.join('\n') || 'No hubs to filter.'
    };
  }
};

export function haversineKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
  return Number((R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))).toFixed(2));
}
