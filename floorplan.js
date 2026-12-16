class FloorplanEditor {
  constructor(canvasId) {
    this.canvas = document.getElementById(canvasId);
    this.ctx = this.canvas.getContext("2d");
    this.currentTool = "wall";
    this.isDrawing = false;
    this.hasContent = false;
    this.lastX = 0;
    this.lastY = 0;

    this.furnitureLabels = {
      door: "🚪 Dörr",
      bed: "🛏️ Säng",
      sofa: "🛋️ Soffa",
      table: "🪑 Matbord",
      kitchen: "🍳 Kök",
      wc: "🚽 WC"
    };

    this.drawGrid();
    this.bindEvents();
  }

  drawGrid() {
    const { width, height } = this.canvas;
    this.ctx.fillStyle = "#ffffff";
    this.ctx.fillRect(0, 0, width, height);

    this.ctx.strokeStyle = "#eef2f0";
    this.ctx.lineWidth = 1;
    const step = 20;

    for (let x = 0; x <= width; x += step) {
      this.ctx.beginPath();
      this.ctx.moveTo(x, 0);
      this.ctx.lineTo(x, height);
      this.ctx.stroke();
    }
    for (let y = 0; y <= height; y += step) {
      this.ctx.beginPath();
      this.ctx.moveTo(0, y);
      this.ctx.lineTo(width, y);
      this.ctx.stroke();
    }
    this.hasContent = false;
  }

  getCoords(e) {
    const rect = this.canvas.getBoundingClientRect();
    const scaleX = this.canvas.width / rect.width;
    const scaleY = this.canvas.height / rect.height;
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    return {
      x: (clientX - rect.left) * scaleX,
      y: (clientY - rect.top) * scaleY
    };
  }

  bindEvents() {
    // Verktygsknappar
    document.querySelectorAll(".tool-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll(".tool-btn").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        this.currentTool = btn.dataset.tool;
      });
    });

    document.getElementById("btn-clear-floorplan").addEventListener("click", () => {
      this.drawGrid();
    });

    // Rita väggar eller placera möbler
    const startAction = (e) => {
      const { x, y } = this.getCoords(e);
      if (this.currentTool === "wall") {
        this.isDrawing = true;
        this.lastX = x;
        this.lastY = y;
      } else {
        this.placeFurniture(x, y, this.currentTool);
      }
    };

    const moveAction = (e) => {
      if (!this.isDrawing || this.currentTool !== "wall") return;
      e.preventDefault();
      const { x, y } = this.getCoords(e);
      this.ctx.strokeStyle = "#14211d";
      this.ctx.lineWidth = 5;
      this.ctx.lineCap = "round";
      this.ctx.beginPath();
      this.ctx.moveTo(this.lastX, this.lastY);
      this.ctx.lineTo(x, y);
      this.ctx.stroke();
      this.lastX = x;
      this.lastY = y;
      this.hasContent = true;
    };

    const stopAction = () => {
      this.isDrawing = false;
    };

    this.canvas.addEventListener("mousedown", startAction);
    this.canvas.addEventListener("mousemove", moveAction);
    window.addEventListener("mouseup", stopAction);

    this.canvas.addEventListener("touchstart", startAction, { passive: false });
    this.canvas.addEventListener("touchmove", moveAction, { passive: false });
    window.addEventListener("touchend", stopAction);
  }

  placeFurniture(x, y, tool) {
    const label = this.furnitureLabels[tool];
    if (!label) return;

    this.ctx.fillStyle = "#e7f2ed";
    this.ctx.strokeStyle = "#1b5e43";
    this.ctx.lineWidth = 1.5;
    this.ctx.fillRect(x - 42, y - 16, 84, 32);
    this.ctx.strokeRect(x - 42, y - 16, 84, 32);

    this.ctx.fillStyle = "#14211d";
    this.ctx.font = "bold 12px sans-serif";
    this.ctx.textAlign = "center";
    this.ctx.textBaseline = "middle";
    this.ctx.fillText(label, x, y);
    this.hasContent = true;
  }

  exportDataUrl() {
    return this.hasContent ? this.canvas.toDataURL("image/png") : null;
  }
}
