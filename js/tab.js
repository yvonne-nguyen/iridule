// scrolling tab title: the pattern loops one character at a time,
// repeated so it fills the whole tab width
var pattern = "⋆꙳•❅‧*₊⋆☃︎ ‧*❆ ₊⋆";

// split into characters, keeping the invisible ︎ with the snowman
// before it (it keeps ☃︎ a plain text symbol instead of a colour emoji)
var chars = [];
Array.from(pattern).forEach(function (c) {
  if (c === "︎" && chars.length) chars[chars.length - 1] += c;
  else chars.push(c);
});
var msg = [].concat(chars, chars, chars);

var pos = 0;
function scrollTitle() {
  document.title = msg.slice(pos).concat(msg.slice(0, pos)).join("");
  pos = (pos + 1) % msg.length;
  setTimeout(scrollTitle, 1000);
}
scrollTitle();
