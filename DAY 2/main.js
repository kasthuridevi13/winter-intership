// const title = document.querySelector('title');
// const message = document.querySelector('.message');
// const para = document.querySelector('p');

// title.textContent = "kasthuri";

// const box = document.getElementById("mybox");
// box.innerHTML = ("<h1>hi</h1>");

// const button = document.getElementById("myButton");
// button.addEventListener("click", function () {
//     alert("hello")
// })

// const highlight = document.getElementById("myHighlight");
// highlight.classList.add("myHighlighted");

let count = 100;
const button = document.getElementById("increase");

button.addEventListener("click", function () {
    count++;
    document.getElementById("count1").textContent = count;
    document.getElementById("count2").textContent = count;
    document.getElementById("count3").textContent = count;
    document.getElementById("count4").textContent = count;
    document.getElementById("count5").textContent = count;
})

