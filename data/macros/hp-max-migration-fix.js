// DO NOT RUN UNLESS REQUESTED TO BY A MEMBER OF THE SHADOWDARK DEVELOPMENT TEAM
//
// This script fixes a rare data migration problem that sometimes occurs when
// upgrading a world from FoundryVTT v13 to FoundryVTT v14. and should fix all
// situations where a Player character's HP is not saving correctly since
// migrating to FoundryVTT v14
//
// Author: Prototype
// Version: 1.0
// Description: Round-trips every world actor through the compendium
//              export/import workflow, which re-runs data model cleaning and
//              migration on the stored source data.
//

async function fixActor(actor) {
	const exported = actor.toCompendium(null, {});
	exported._stats ??= {};
	exported._stats.exportSource = {
		worldId: game.world.id,
		uuid: actor.uuid,
		coreVersion: game.version,
		systemId: game.system.id,
		systemVersion: game.system.version,
	};

	const imported = await actor.constructor.fromImport(exported);

	// Treat as a JSON import using the same workflows used when importing from a compendium pack
	const data = actor.collection.fromCompendium(imported);

	// Preserve certain fields from the destination document
	for (const k of actor.constructor.metadata.preserveOnImport) delete data[k];

	// Commit the import as an update to this document
	await actor.update(data, {diff: false, recursive: false, noHook: true});
}

// Appy fix to all world actors
const actors = game.actors.contents;
ui.notifications.info(`Applying data fix to ${actors.length} actors...`);

let processed = 0;
const failed = [];
for (const actor of actors) {
	try {
		console.log("Applying fix to: ", actor.name);
		await fixActor(actor);
		processed++;
	}
	catch(e) {
		console.error(`Data fix failed for "${actor.name}" (${actor.uuid})`, e);
		failed.push(actor.name);
	}
}

ui.notifications.info(`Data fix complete: ${processed} actors processed`);
if (failed.length > 0) ui.notifications.warn(`Failed: ${failed.join(", ")}`);
