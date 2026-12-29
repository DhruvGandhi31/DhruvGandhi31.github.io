/** Hand-placed diagrams for the project pages. Coordinates are in a 420-wide box, tall enough to read on a phone. */
export interface Box { x: number; y: number; w: number; h?: number; label: string; note?: string; strong?: boolean }
export interface Wire { from: [number, number]; to: [number, number]; label?: string; side?: 'left' | 'right'; both?: boolean; planned?: boolean }
export interface Diagram { height: number; description: string; caption: string; boxes: Box[]; wires: Wire[] }

export const diagrams: Record<string, Diagram> = {
  'distributed-key-value-store': {
    height: 320,
    description: 'A client sends writes to the leader. The leader saves each write to its own disk and copies it to two followers, which confirm once it is on their disks. Prometheus reads metrics from all three servers.',
    caption: 'One write, from the client to a majority of disks.',
    boxes: [
      { x: 110, y: 0, w: 200, label: 'Client', note: 'finds the leader itself' },
      { x: 110, y: 124, w: 200, label: 'Leader', note: 'saves to its disk first', strong: true },
      { x: 0, y: 260, w: 196, label: 'Follower', note: 'saves, then confirms' },
      { x: 224, y: 260, w: 196, label: 'Follower', note: 'saves, then confirms' },
    ],
    wires: [
      { from: [210, 60], to: [210, 124], label: 'write', side: 'right' },
      { from: [150, 184], to: [150, 260], label: 'copy', side: 'left', both: true },
      { from: [270, 184], to: [270, 260], label: 'confirm', side: 'right', both: true },
    ],
  },
  lunaflow: {
    height: 520,
    description: 'A JSON scenario goes into the generator, which writes the ION configuration for every node. The probes, relay and ground station run on one computer. The measurement tool sends traffic, samples the relay and writes CSV files.',
    caption: 'From one JSON file to numbers you can plot.',
    boxes: [
      { x: 90, y: 0, w: 240, label: 'Scenario file', note: 'nodes, windows, storage' },
      { x: 90, y: 112, w: 240, label: 'Generator', note: 'writes ION config, boots nodes', strong: true },
      { x: 0, y: 236, w: 112, label: 'Probes', note: 'far side' },
      { x: 154, y: 236, w: 112, label: 'Relay', note: 'stores, waits', strong: true },
      { x: 308, y: 236, w: 112, label: 'Ground', note: 'Earth' },
      { x: 90, y: 360, w: 240, label: 'Measurement tool', note: 'traffic, storage, losses' },
      { x: 90, y: 460, w: 240, label: 'CSV and JSON results' },
    ],
    wires: [
      { from: [210, 60], to: [210, 112] },
      { from: [210, 172], to: [210, 236] },
      { from: [112, 266], to: [154, 266] },
      { from: [266, 266], to: [308, 266] },
      { from: [210, 296], to: [210, 360], label: 'sampled every 2 s', side: 'right' },
      { from: [210, 420], to: [210, 460] },
    ],
  },
  'netflow-sentry': {
    height: 476,
    description: 'Agents on each machine stream batches of connections to one collector over gRPC and get acknowledgements back. The collector flags unusual activity. Prometheus reads it every five seconds and Grafana draws the result. The collector can also write an archive.',
    caption: 'The archive is optional. It hasn’t been tested against real cloud storage yet.',
    boxes: [
      { x: 0, y: 0, w: 196, label: 'Agent', note: 'one on each machine' },
      { x: 224, y: 0, w: 196, label: 'Agent', note: 'one on each machine' },
      { x: 60, y: 146, w: 300, label: 'Collector', note: 'makes metrics, flags spikes', strong: true },
      { x: 0, y: 292, w: 196, label: 'Prometheus', note: 'asks every 5 seconds' },
      { x: 224, y: 292, w: 196, label: 'Archive', note: 'compressed files' },
      { x: 0, y: 416, w: 196, label: 'Grafana', note: 'ten panels' },
    ],
    wires: [
      { from: [98, 60], to: [98, 146], label: 'batches', side: 'right', both: true },
      { from: [322, 60], to: [322, 146], label: 'receipts', side: 'left', both: true },
      { from: [98, 292], to: [98, 206], label: 'metrics', side: 'right' },
      { from: [322, 206], to: [322, 292], label: 'optional', side: 'left', planned: true },
      { from: [98, 416], to: [98, 352], label: 'queries', side: 'right' },
    ],
  },
  ticketflow: {
    height: 420,
    description: 'A client talks only to the gateway. The gateway sends event requests to the events service and seat requests to the seats service. Each service has its own PostgreSQL database.',
    caption: 'Both databases sit on one PostgreSQL server.',
    boxes: [
      { x: 110, y: 0, w: 200, label: 'Client', note: 'knows one address' },
      { x: 60, y: 112, w: 300, label: 'Gateway', note: 'YARP reverse proxy', strong: true },
      { x: 0, y: 236, w: 196, label: 'Events service', note: 'what and when' },
      { x: 224, y: 236, w: 196, label: 'Seats service', note: 'hold, book, release' },
      { x: 0, y: 360, w: 196, label: 'Events database' },
      { x: 224, y: 360, w: 196, label: 'Seats database' },
    ],
    wires: [
      { from: [210, 60], to: [210, 112] },
      { from: [98, 172], to: [98, 236] },
      { from: [322, 172], to: [322, 236] },
      { from: [98, 296], to: [98, 360] },
      { from: [322, 296], to: [322, 360] },
    ],
  },
  threatlens: {
    height: 420,
    description: 'On AWS, a sample feed goes to a collect function, then through a queue to a clean-up function, then into an evidence store. On a laptop, the AI drafts a finding from that evidence, code checks the draft, a person reviews it, and approved findings are exported.',
    caption: 'The left side ran on AWS. The right side runs on my laptop.',
    boxes: [
      { x: 0, y: 0, w: 196, label: 'Sample feed', note: 'made-up entries' },
      { x: 0, y: 112, w: 196, label: 'Collect', note: 'Lambda, keeps a copy' },
      { x: 0, y: 236, w: 196, label: 'Clean up', note: 'Lambda, drops repeats' },
      { x: 0, y: 360, w: 196, label: 'Evidence', note: 'DynamoDB' },
      { x: 224, y: 360, w: 196, label: 'Draft', note: 'Claude, or a template' },
      { x: 224, y: 236, w: 196, label: 'Checks', note: 'code, not AI', strong: true },
      { x: 224, y: 112, w: 196, label: 'A person', note: 'approves or rejects', strong: true },
      { x: 224, y: 0, w: 196, label: 'Export', note: 'approved findings only' },
    ],
    wires: [
      { from: [98, 60], to: [98, 112] },
      { from: [98, 172], to: [98, 236], label: 'queue', side: 'right' },
      { from: [98, 296], to: [98, 360] },
      { from: [196, 390], to: [224, 390] },
      { from: [322, 360], to: [322, 296] },
      { from: [322, 236], to: [322, 172] },
      { from: [322, 112], to: [322, 60] },
    ],
  },
  flowforge: {
    height: 544,
    description: 'A signed request goes to the control API, which records the run and starts Step Functions. Step Functions sends one step at a time to the worker, which checks the limits and runs the task. Results go to a run record in DynamoDB, and step outputs go to S3.',
    caption: 'The worker checks the limits again before every step.',
    boxes: [
      { x: 110, y: 0, w: 200, label: 'Request', note: 'signed, or refused' },
      { x: 60, y: 112, w: 300, label: 'Control API', note: 'records the run, then starts it' },
      { x: 60, y: 236, w: 300, label: 'Step Functions', note: 'runs the steps in order' },
      { x: 60, y: 360, w: 300, label: 'Worker', note: 'checks limits, runs the task', strong: true },
      { x: 0, y: 484, w: 196, label: 'Run record', note: 'DynamoDB' },
      { x: 224, y: 484, w: 196, label: 'Step outputs', note: 'S3' },
    ],
    wires: [
      { from: [210, 60], to: [210, 112] },
      { from: [210, 172], to: [210, 236] },
      { from: [210, 296], to: [210, 360], label: 'one step at a time', side: 'right' },
      { from: [98, 420], to: [98, 484] },
      { from: [322, 420], to: [322, 484] },
    ],
  },
};
