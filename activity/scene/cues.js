// Moments in the room that something else may want to answer. The sound listens to these, so nothing in
// the room needs to know that sound exists.
//
//   act (gesture name)   a horse starts a gesture from gestures.js
//   cardOut              a card leaves the shoe
//   cardLand             a card lands on the felt
//   cardFlip             a card is turned over where it lies
//   cardsSwept           the round's cards are raked to the discard rack
//   bananaLand (n)       a banana lands on a pile, as its nth banana
//   bananasFly           a blackjack throws bananas in the air
//   slam (strength)      hooves, or a head, hit the table in a fury; 0 to 1, how hard
//   scatter              everything on the table is sent flying
//   tableFlip            the table is heaved over and thrown clear
//   tableCrash           the thrown table comes down
//   blow (strength)      a hoof lands on the dealer; 0 to 1, how hard
//   dealerPanic          the dealer sees what is about to be done to it
//   gunOut, gunCock, gunshot, bulletHit, blowSmoke         the dealer is shot
//   katanaGrip, slash, sheathe, sheatheClick, spurt        its head is cut off
//   bananaCharge, sonicBoom, pierce, bananaInWall          a banana goes through it
//   headDown (strength)  a head comes down on the table
//   trapdoorCreak, trapdoorOpen, fallIn, landIn, trapdoorShut      the next dealer arrives
//   poof                 what is left of the last one goes up in smoke
//   tableSet             the table is set back on its feet
//   chairScrape          a chair is pushed back or pulled in
//   chairFall            a chair goes over
//   step                 a footfall of a horse walking
//   thud                 a horse hits the floor
//   blackjack, bigWin, win, push, loss, bigLoss, broke     how a player's round ended
//   press                a button answers a tap or a key
//   refuse               the server said no

const listeners = new Set();

export function cue(name, detail) {
  for (const hear of listeners) hear(name, detail);
}

export function onCue(hear) {
  listeners.add(hear);
}
