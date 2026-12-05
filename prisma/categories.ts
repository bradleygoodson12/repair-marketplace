// autoApprovable: true means a pro whose *every* selected category is in
// this bucket skips manual admin review and goes live instantly (see
// api/pro-profile/route.ts) — reserved for trades that are rarely licensed
// and carry comparatively low safety/liability risk. Anything licensed
// almost everywhere, or with real injury/structural/environmental-hazard
// stakes, stays false. This is a starting classification, not a legal
// determination for any specific state — adjust freely.
export const CATEGORIES = [
  { name: 'Appliance Repair', slug: 'appliance-repair', icon: '🧊', description: 'Refrigerators, washers, dryers, ovens & more', autoApprovable: true },
  { name: 'Plumbing', slug: 'plumbing', icon: '🚰', description: 'Leaks, clogs, water heaters, fixture installs', autoApprovable: false },
  { name: 'Electrical', slug: 'electrical', icon: '💡', description: 'Wiring, outlets, panels, lighting', autoApprovable: false },
  { name: 'HVAC', slug: 'hvac', icon: '🌡️', description: 'Heating, cooling & ventilation repair', autoApprovable: false },
  { name: 'Handyman', slug: 'handyman', icon: '🛠️', description: 'General repairs & small home projects', autoApprovable: true },
  { name: 'Roofing', slug: 'roofing', icon: '🏠', description: 'Leak repair, shingle replacement, inspections', autoApprovable: false },
  { name: 'Painting', slug: 'painting', icon: '🎨', description: 'Interior & exterior painting', autoApprovable: true },
  { name: 'Flooring', slug: 'flooring', icon: '🧱', description: 'Repair & install hardwood, tile, carpet', autoApprovable: true },
  { name: 'Carpentry', slug: 'carpentry', icon: '🪵', description: 'Trim, framing, custom woodwork & repairs', autoApprovable: true },
  { name: 'Drywall Repair', slug: 'drywall-repair', icon: '🧰', description: 'Holes, cracks, patching & texture matching', autoApprovable: true },
  { name: 'Garage Door Repair', slug: 'garage-door-repair', icon: '🚪', description: 'Openers, springs, tracks & panel repair', autoApprovable: false },
  { name: 'Fencing', slug: 'fencing', icon: '🚧', description: 'Repair, install & replace fences and gates', autoApprovable: true },
  { name: 'Gutter Cleaning & Repair', slug: 'gutter-repair', icon: '🍂', description: 'Cleaning, resealing, downspouts & guards', autoApprovable: true },
  { name: 'Deck & Patio Repair', slug: 'deck-patio-repair', icon: '🪑', description: 'Board replacement, staining, railings', autoApprovable: false },
  { name: 'Window Repair & Installation', slug: 'window-repair', icon: '🪟', description: 'Glass, seals, screens, frames & new installs', autoApprovable: true },
  { name: 'Door & Lock Repair', slug: 'door-lock-repair', icon: '🔐', description: 'Interior/exterior doors, hardware, locksmith work', autoApprovable: true },
  { name: 'Masonry & Concrete', slug: 'masonry-concrete', icon: '🪨', description: 'Driveways, walkways, brick & stone repair', autoApprovable: false },
  { name: 'Pest Control', slug: 'pest-control', icon: '🐜', description: 'Inspections, treatment & prevention', autoApprovable: false },
  { name: 'Siding Repair', slug: 'siding-repair', icon: '🏚️', description: 'Patch, replace & reseal exterior siding', autoApprovable: true },
  { name: 'Tile & Grout', slug: 'tile-grout', icon: '🔲', description: 'Regrouting, recaulking & tile replacement', autoApprovable: true },
  { name: 'Cabinet Repair & Refacing', slug: 'cabinet-repair', icon: '🗄️', description: 'Hinges, drawers, refacing & resurfacing', autoApprovable: true },
  { name: 'Water Heater Repair', slug: 'water-heater-repair', icon: '🔥', description: 'Repair, flush & replace tank & tankless units', autoApprovable: false },
  { name: 'Septic & Sewer', slug: 'septic-sewer', icon: '🚽', description: 'Line clearing, inspections & septic service', autoApprovable: false },
  { name: 'Pool & Spa Repair', slug: 'pool-spa-repair', icon: '🏊', description: 'Pumps, filters, leaks & equipment repair', autoApprovable: false },
  { name: 'Foundation Repair', slug: 'foundation-repair', icon: '🏗️', description: 'Cracks, settling, waterproofing & leveling', autoApprovable: false },
  { name: 'Crawlspace Repair', slug: 'crawlspace-repair', icon: '🕳️', description: 'Moisture control, encapsulation & structural repair', autoApprovable: false },
  { name: 'House Cleaning', slug: 'house-cleaning', icon: '🧹', description: 'Deep cleaning, move-in/move-out & recurring service', autoApprovable: true },
  { name: 'Pressure Washing', slug: 'pressure-washing', icon: '💦', description: 'Driveways, siding, decks & exterior surfaces', autoApprovable: true },
  { name: 'Insulation', slug: 'insulation', icon: '🏡', description: 'Attic, wall & crawlspace insulation install & repair', autoApprovable: true },
  { name: 'Structural Engineering', slug: 'structural-engineering', icon: '📐', description: 'Inspections, load-bearing assessments & permits', autoApprovable: false },
  { name: 'Tree Service', slug: 'tree-service', icon: '🌳', description: 'Removal, trimming, stump grinding & storm cleanup', autoApprovable: false },
  { name: 'Landscaping & Lawn Care', slug: 'landscaping-lawn-care', icon: '🌿', description: 'Mowing, lawn treatment, mulching & yard cleanup', autoApprovable: true },
  // Added to round out coverage for items that commonly show up in a home
  // inspection report or a pre-listing/pre-closing punch list but didn't
  // map cleanly onto any trade above.
  { name: 'Mold Remediation', slug: 'mold-remediation', icon: '🦠', description: 'Inspection, testing & removal of mold and moisture damage', autoApprovable: false },
  { name: 'Radon Mitigation', slug: 'radon-mitigation', icon: '🌫️', description: 'Radon testing & mitigation system installation', autoApprovable: false },
  { name: 'Asbestos & Lead Paint Testing', slug: 'asbestos-lead-testing', icon: '⚠️', description: 'Testing, abatement & safe removal of asbestos and lead-based paint', autoApprovable: false },
  { name: 'Chimney & Fireplace Repair', slug: 'chimney-fireplace-repair', icon: '🧯', description: 'Chimney sweeping, repair, relining & fireplace service', autoApprovable: false },
  { name: 'Basement Waterproofing', slug: 'basement-waterproofing', icon: '🌊', description: 'Interior & exterior drainage, sump pumps & moisture control', autoApprovable: false },
  { name: 'Well Pump & Water Treatment', slug: 'well-water-treatment', icon: '💧', description: 'Well pump repair, water softeners & filtration systems', autoApprovable: false },
  { name: 'Asphalt & Driveway Paving', slug: 'asphalt-paving', icon: '🛣️', description: 'Driveway paving, sealcoating & asphalt repair', autoApprovable: true },
  { name: 'Irrigation & Sprinkler Repair', slug: 'irrigation-sprinkler', icon: '🚿', description: 'Sprinkler system install, repair & winterization', autoApprovable: true },
  { name: 'Carpet Cleaning', slug: 'carpet-cleaning', icon: '🧽', description: 'Deep carpet & upholstery cleaning', autoApprovable: true },
  { name: 'Countertop Installation & Repair', slug: 'countertop-repair', icon: '🍽️', description: 'Kitchen & bath countertop install, repair & resurfacing', autoApprovable: true },
  { name: 'Solar Panel Install & Repair', slug: 'solar-panel', icon: '☀️', description: 'Solar panel installation, repair & system inspections', autoApprovable: false },
  { name: 'Junk Removal & Debris Hauling', slug: 'junk-removal', icon: '🗑️', description: 'Clean-outs, debris hauling & furniture removal', autoApprovable: true },
];
