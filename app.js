document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById("calculator-form");
  const dateFromEl = document.getElementById("date-from");
  const dateToEl = document.getElementById("date-to");
  const currencyRadios = document.getElementsByName("currency");
  
  const calculateBtn = document.getElementById("calculate-btn");
  const btnText = calculateBtn.querySelector(".btn-text");
  const spinner = calculateBtn.querySelector(".spinner");
  
  const errorMsg = document.getElementById("error-message");
  const errorText = errorMsg.querySelector(".text");
  
  const resultCard = document.getElementById("result-card");
  const resultPrice = document.getElementById("result-price");
  const resultMeta = document.getElementById("result-meta");

  // Setup Date Constraints (Max 365 days ago, up to today)
  const today = new Date();
  const maxDateStr = today.toISOString().split("T")[0];
  
  const minDate = new Date();
  minDate.setDate(today.getDate() - 365);
  const minDateStr = minDate.toISOString().split("T")[0];

  dateFromEl.setAttribute("max", maxDateStr);
  dateFromEl.setAttribute("min", minDateStr);
  dateToEl.setAttribute("max", maxDateStr);
  dateToEl.setAttribute("min", minDateStr);

  // Set default values (Last 30 days)
  const defaultFrom = new Date();
  defaultFrom.setDate(today.getDate() - 30);
  
  dateFromEl.value = defaultFrom.toISOString().split("T")[0];
  dateToEl.value = maxDateStr;

  function showError(msg) {
    errorText.textContent = msg;
    errorMsg.classList.remove("hidden");
    resultCard.classList.add("hidden");
  }

  function hideError() {
    errorMsg.classList.add("hidden");
  }

  function setLoading(isLoading) {
    calculateBtn.disabled = isLoading;
    if (isLoading) {
      btnText.classList.add("hidden");
      spinner.classList.remove("hidden");
    } else {
      btnText.classList.remove("hidden");
      spinner.classList.add("hidden");
    }
  }

  function formatCurrency(value, currency) {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency.toUpperCase(),
      minimumFractionDigits: 4,
      maximumFractionDigits: 4
    }).format(value);
  }

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    hideError();
    
    // Get form values
    const fromVal = dateFromEl.value;
    const toVal = dateToEl.value;
    let selectedCurrency = "usd";
    
    for (const radio of currencyRadios) {
      if (radio.checked) {
        selectedCurrency = radio.value;
        break;
      }
    }

    if (!fromVal || !toVal) {
      showError("Please select both start and end dates.");
      return;
    }

    // Validation
    const startDate = new Date(fromVal);
    const endDate = new Date(toVal);
    endDate.setHours(23, 59, 59, 999); // Ensure end of the day

    if (startDate > endDate) {
      showError("Start date cannot be after end date.");
      return;
    }

    if (startDate < minDate || endDate < minDate) {
      showError("CoinGecko public API limits historical data to the past 365 days.");
      return;
    }

    const fromTimestamp = Math.floor(startDate.getTime() / 1000);
    const toTimestamp = Math.floor(endDate.getTime() / 1000);

    setLoading(true);
    resultCard.classList.add("hidden");

    try {
      const url = `https://api.coingecko.com/api/v3/coins/tezos/market_chart/range?vs_currency=${selectedCurrency}&from=${fromTimestamp}&to=${toTimestamp}`;
      
      const response = await fetch(url);
      
      if (response.status === 429) {
        throw new Error("Rate limit exceeded. CoinGecko allows ~10-30 requests/minute. Please wait a moment and try again.");
      }
      
      if (!response.ok) {
        throw new Error(`API Error: ${response.status} ${response.statusText}`);
      }

      const data = await response.json();
      
      const prices = data.prices;
      if (!prices || prices.length === 0) {
        showError("No price data found for this date range.");
        setLoading(false);
        return;
      }

      // Get closing quote at the end of each day
      const closingPricesByDay = {};
      
      for (const [timestamp, price] of prices) {
        // Convert timestamp to a localized date string (UTC)
        const dateStr = new Date(timestamp).toISOString().split('T')[0];
        
        // Since prices are chronologically ordered by the API,
        // the latest price seen for a specific day replaces earlier ones.
        closingPricesByDay[dateStr] = price;
      }

      const closingPrices = Object.values(closingPricesByDay);

      // Calculate average of closing prices
      const sum = closingPrices.reduce((acc, val) => acc + val, 0);
      const avg = sum / closingPrices.length;

      // Update UI
      resultPrice.textContent = formatCurrency(avg, selectedCurrency);
      resultMeta.textContent = `Based on ${closingPrices.length} daily closing price points.`;
      
      // Show result
      resultCard.classList.remove("hidden");

    } catch (err) {
      showError(err.message || "Failed to fetch data. Please try again later.");
    } finally {
      setLoading(false);
    }
  });
});
