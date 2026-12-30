// Prepared answers from the team's technical document, used when the model in
// _src/vespera-chat can't be reached. Each has the words that point to it;
// longer matches count for more.
const ANSWERS = [
  [['timeline', 'roadmap', 'when', 'phase', 'schedule', 'launch date', 'how long until', 'plan'],
    'There are three phases. First, engineering test units and certification with commercial lunar test beds. Then, in the early 2030s, the first stations are delivered alongside power systems on heavy landers. Once the lunar base is running, it grows into a commercial charging network.'],
  [['what rovers', 'which rovers', 'rovers', 'vehicles', 'ltv', 'lrv', 'compatible', 'designed for', 'astrolab', 'pegasus', 'autonomous'],
    'SCIRV is designed for crewed rovers, from unpressurised crew transporters to long-range pressurised mobile laboratories, and for autonomous rovers too. The calculations use a rover of about 0.95 tonnes, in the class of the Artemis Lunar Terrain Vehicles.'],
  [['companies', 'company', 'customers', 'business', 'charging network', 'use vespera', 'license', 'licence', 'revenue', 'buy', 'mining', 'service'],
    'Charging would be offered as a service to governments and companies. Mining operators and space agencies would pay for the energy they use, and rover companies could pay a monthly fee for access to the stations. Companies could also buy their own stations, and rover makers could license the plug standard.'],
  [['handle connect', 'connect', 'plug', 'handle', 'inlet', 'connector', 'astronaut', 'socket'],
    'An astronaut takes the charging handle from the station and plugs it into the matching inlet on the rover. The station then supplies 120 V DC, the standard used by NASA and the ISS. You can turn the connector around in 3D further up this page.'],
  [['power grids', 'grid', 'power source', 'lunagrid', 'vsat', 'solar', 'nuclear', 'fission', 'fuel cell', 'energy come', 'electricity'],
    'SCIRV stations connect to the power grid of a lunar base. That power can come from Regenerative Fuel Cells, Fission Surface Power reactors or vertical solar arrays such as NASA\u2019s VSAT. Grids like Astrobotic\u2019s LunaGrid could also supply them.'],
  [['charging time', 'how long', 'how fast', 'hours', 'battery', 'kwh', 'kilowatt', 'range', 'charge take'],
    'SCIRV is designed to recharge a rover within 12 hours, drawing about 5 to 7 kW per station from the grid. That covers a battery of roughly 35 to 53 kWh, enough for a 20 km, 8 hour day of driving.'],
  [['where', 'location', 'shackleton', 'crater', 'south pole', 'shadow'],
    'The planned location is Shackleton Crater near the lunar south pole, close to NASA\u2019s planned Artemis base. The equipment is designed for extreme cold in permanent shadow and for heat on the sunlit rim.'],
  [['cold', 'heat', 'temperature', 'radiator', 'cool', 'vacuum', 'dimensions', 'how big', 'size', 'weigh', 'mass', 'tall'],
    'The station is 750 mm wide, 420 mm deep and 1650 mm tall, with an estimated mass of about 40 kg. A 51 cm by 51 cm titanium-water radiator on top releases waste heat, because heat can only leave by radiation in a vacuum.'],
  [['who are you', 'who made', 'who created', 'who is', 'team', 'students', 'founder', 'conrad', 'behind', 'emma', 'bernie', 'wilson', 'angus', 'kyra'],
    'Vespera Dynamics is five Australian students in the Conrad Challenge: Bernie Dyke, Emma Giasoumi, Wilson Steinbach, Angus Mann and Kyra Loft-Morrow. They met at Space Camp at the U.S. Space and Rocket Center.'],
  [['what is scirv', 'scirv stand', 'what does scirv', 'what is vespera', 'what do you do', 'explain', 'goal', 'why'],
    'SCIRV is the Standardised Charging Interface for Roving Vehicles: a charging station for lunar rovers, plus a handle and inlet any rover maker can adopt. The idea is similar to electric car charging networks on Earth.'],
  [['cost', 'price', 'how much', 'expensive', 'funding', 'invest'],
    'The estimated costs are in the technical document, which you can open from this page. The main saving is that companies can share stations instead of each launching their own chargers, radiators and oversized batteries.'],
];

export function preparedAnswer(question) {
  const text = ` ${question.toLowerCase().replace(/[^a-z0-9]+/g, ' ')} `;
  let best = null, top = 0;
  for (const [words, answer] of ANSWERS) {
    const score = words.reduce((sum, word) => sum + (text.includes(` ${word}`) ? word.length : 0), 0);
    if (score > top) [best, top] = [answer, score];
  }
  return best;
}
