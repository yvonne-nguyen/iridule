var msg = "・゜✧.・.";
var pos = 0;
function scrollTitle() {
  document.title = msg.substring(pos) + msg.substring(0, pos);
  pos = (pos + 1) % msg.length;
  setTimeout(scrollTitle, 1000);
}
scrollTitle();
