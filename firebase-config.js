<script type="module">
  // Import the functions you need from the SDKs you need
  import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
  import { getAnalytics } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-analytics.js";
  // TODO: Add SDKs for Firebase products that you want to use
  // https://firebase.google.com/docs/web/setup#available-libraries

  // Your web app's Firebase configuration
  // For Firebase JS SDK v7.20.0 and later, measurementId is optional
  const firebaseConfig = {
    apiKey: "AIzaSyDDdBpDP_AcmbSuWv5YJzbTH2UrkigMD5g",
    authDomain: "kairos-pedidos.firebaseapp.com",
    projectId: "kairos-pedidos",
    storageBucket: "kairos-pedidos.firebasestorage.app",
    messagingSenderId: "83885221382",
    appId: "1:83885221382:web:32f1031902a026b5f78587",
    measurementId: "G-LJYPXHSTM5"
  };

  // Initialize Firebase
  const app = initializeApp(firebaseConfig);
  const analytics = getAnalytics(app);
</script>