// The name the page gives an item a KO's label names (src/doublesKnockouts.mjs, killLabelOf), by its kind: the number
// the replay records as an item's type, which is the decomp's It_Kind enum (doldecomp/melee src/melee/it/forward.h,
// master 2f8eab8, its entries counted from It_Kind_Capsule = 0; every number below checked against the enum's
// identifier, given beside it). The names are Melee's own English ones, this project's wording. Only the items a
// fighter can hold, throw or drop are listed -- the common items, and the character items that are held: a kind not
// here is named "Item".
const ITEM_NAMES: Record<number, string> = {
  0: "Capsule", // It_Kind_Capsule
  1: "Crate", // It_Kind_Box
  2: "Barrel", // It_Kind_Taru
  3: "Egg", // It_Kind_Egg
  4: "Party Ball", // It_Kind_Kusudama
  5: "Barrel Cannon", // It_Kind_TaruCann
  6: "Bob-omb", // It_Kind_BombHei
  7: "Mr. Saturn", // It_Kind_Dosei
  8: "Heart Container", // It_Kind_Heart
  9: "Maxim Tomato", // It_Kind_Tomato
  10: "Starman", // It_Kind_Star
  11: "Home-Run Bat", // It_Kind_Bat
  12: "Beam Sword", // It_Kind_Sword
  13: "Parasol", // It_Kind_Parasol
  14: "Green Shell", // It_Kind_G_Shell
  15: "Red Shell", // It_Kind_R_Shell
  16: "Ray Gun", // It_Kind_L_Gun
  17: "Freezie", // It_Kind_Freeze
  18: "Food", // It_Kind_Foods
  19: "Motion-Sensor Bomb", // It_Kind_MSBomb
  20: "Flipper", // It_Kind_Flipper
  21: "Super Scope", // It_Kind_S_Scope
  22: "Star Rod", // It_Kind_StarRod
  23: "Lip's Stick", // It_Kind_LipStick
  24: "Fan", // It_Kind_Harisen
  25: "Fire Flower", // It_Kind_F_Flower
  26: "Super Mushroom", // It_Kind_Kinoko
  27: "Poison Mushroom", // It_Kind_DKinoko
  28: "Hammer", // It_Kind_Hammer
  29: "Warp Star", // It_Kind_WStar
  30: "Screw Attack", // It_Kind_ScBall
  31: "Bunny Hood", // It_Kind_RabbitC
  32: "Metal Box", // It_Kind_MetalB
  33: "Cloaking Device", // It_Kind_Spycloak
  34: "Poké Ball", // It_Kind_M_Ball
  58: "Bomb", // It_Kind_Link_Bomb
  59: "Bomb", // It_Kind_CLink_Bomb
  99: "Turnip", // It_Kind_Peach_Turnip
};

export function itemName(kind: number): string {
  return ITEM_NAMES[kind] ?? "Item";
}
