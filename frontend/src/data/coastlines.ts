// Simplified Indian Ocean coastline polylines [lat, lon] for 3D spatial context

export interface CoastPolyline {
  name: string;
  coords: Array<[number, number]>;
}

export const INDIAN_OCEAN_COASTLINES: CoastPolyline[] = [
  {
    name: 'India & Arabian Sea Coast',
    coords: [
      [25.2, 61.5],
      [24.8, 66.8],
      [23.2, 68.5],
      [21.6, 69.5],
      [20.8, 70.9],
      [21.5, 72.5],
      [19.1, 72.8],
      [17.0, 73.3],
      [15.4, 73.8],
      [13.8, 74.6],
      [11.8, 75.4],
      [9.9, 76.2],
      [8.1, 77.5],
      [9.2, 79.2],
      [10.8, 79.8],
      [13.1, 80.3],
      [15.8, 80.8],
      [17.7, 83.3],
      [19.8, 85.8],
      [21.6, 87.5],
      [22.1, 89.2],
      [21.2, 92.1],
      [18.5, 93.8],
      [16.0, 94.3]
    ]
  },
  {
    name: 'Sri Lanka',
    coords: [
      [9.8, 80.1],
      [8.8, 81.2],
      [7.4, 81.8],
      [6.0, 80.5],
      [6.9, 79.8],
      [8.3, 79.8],
      [9.8, 80.1]
    ]
  },
  {
    name: 'Arabian Peninsula & Horn of Africa',
    coords: [
      [25.5, 56.4],
      [23.6, 58.6],
      [20.5, 58.9],
      [17.0, 54.1],
      [14.5, 49.5],
      [12.7, 45.0],
      [11.9, 51.2],
      [8.5, 50.2],
      [4.5, 47.9],
      [1.8, 45.1]
    ]
  },
  {
    name: 'Andaman & Nicobar Ridge',
    coords: [
      [13.6, 92.9],
      [12.4, 92.7],
      [11.6, 92.7],
      [10.6, 92.5],
      [9.1, 92.8],
      [7.1, 93.8]
    ]
  }
];
