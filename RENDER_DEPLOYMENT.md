# 🚀 Deploying Backend to Render

Follow these steps to deploy your backend to **Render**:

## Step 1: Push Code to GitHub

```bash
cd "D:\New folder\AI Website"
git add .
git commit -m "Ready for Render deployment"
git push
```

## Step 2: Create Render Account & Connect Repository

1. Go to https://render.com
2. Sign up (or log in)
3. Click **"New +"** → **"Web Service"**
4. Select **"Connect GitHub account"**
5. Find and select your `AI Website` repository
6. Click **"Connect"**

## Step 3: Configure Web Service

| Setting | Value |
|---------|-------|
| **Name** | ai-chat-backend |
| **Environment** | Node |
| **Build Command** | `npm install` |
| **Start Command** | `npm start` |
| **Plan** | Free (or Pro for production) |

## Step 4: Add Environment Variables

In the **Environment** section, add:

```
NVIDIA_API_KEY = your_actual_nvidia_api_key_here
NODE_ENV = production
```

⚠️ **Important:** Replace `your_actual_nvidia_api_key_here` with your real NVIDIA API key

## Step 5: Deploy

Click **"Create Web Service"** and wait for deployment to complete.

**Your Backend URL will be:** `https://ai-chat-backend.onrender.com` (or similar)

---

## Step 6: Update Frontend URL

After Render shows your backend URL, update the frontend:

1. Open `frontend/script.js`
2. Find this line:
   ```javascript
   API_BASE = 'YOUR_RENDER_BACKEND_URL_HERE';
   ```
3. Replace with your actual Render URL:
   ```javascript
   API_BASE = 'https://ai-chat-backend.onrender.com';
   ```

## Step 7: Deploy Frontend to Vercel

1. Push the updated code to GitHub:
   ```bash
   git add frontend/script.js
   git commit -m "Update backend URL"
   git push
   ```

2. Vercel will auto-deploy your changes

---

## 🔍 Troubleshooting

### "Backend URL not working"
- ✅ Make sure Render deployment is complete (green checkmark)
- ✅ Check NVIDIA_API_KEY is correctly set in Render
- ✅ Verify the URL in script.js matches your Render URL

### "Free tier goes to sleep"
- Render free tier spins down after 15 minutes of inactivity
- First request takes ~30 seconds to wake up
- Upgrade to **Pro** for always-on

### "CORS errors"
- Backend already has CORS enabled
- Make sure frontend URL matches the one accessing it

---

## ✅ Deployment Complete!

Your application stack:
- **Frontend:** Vercel (https://your-app.vercel.app)
- **Backend:** Render (https://ai-chat-backend.onrender.com)

Both are now live and connected! 🎉
