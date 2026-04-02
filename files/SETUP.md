# 🌍 WANDERLUST — AWS Setup Guide
# Complete Step-by-Step (Free Tier Friendly)

---

## WHAT YOU'LL CREATE

```
Browser → API Gateway → Lambda → DynamoDB  (post metadata)
Browser →    S3 (images via pre-signed URL)
```

**Free tier usage (stays within limits):**
- DynamoDB: 25 GB storage, 25 read/write units free
- Lambda: 1M requests/month free
- API Gateway: 1M API calls/month free
- S3: 5 GB storage, 20K GET / 2K PUT free

**Region recommendation for India:** `ap-south-1` (Mumbai)

---

## STEP 1 — Create an S3 Bucket

1. Go to **AWS Console → S3 → Create bucket**
2. **Bucket name:** `wanderlust-images-<yourname>` ← must be globally unique
3. **Region:** `ap-south-1`
4. **Block Public Access:** UNCHECK "Block all public access" → Confirm
5. Click **Create bucket**

### 1a. Set Bucket Policy (public read for images)

Go to your bucket → **Permissions → Bucket Policy** → paste:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "PublicReadImages",
      "Effect": "Allow",
      "Principal": "*",
      "Action": "s3:GetObject",
      "Resource": "arn:aws:s3:::YOUR_BUCKET_NAME/*"
    }
  ]
}
```
Replace `YOUR_BUCKET_NAME` with your actual bucket name. Click **Save**.

### 1b. Set CORS on S3 (allows browser uploads)

Go to **Permissions → CORS** → paste:

```json
[
  {
    "AllowedHeaders": ["*"],
    "AllowedMethods": ["GET", "PUT", "POST"],
    "AllowedOrigins": ["*"],
    "ExposeHeaders": ["ETag"]
  }
]
```
Click **Save**.

---

## STEP 2 — Create DynamoDB Table

1. Go to **AWS Console → DynamoDB → Create table**
2. **Table name:** `wanderlust-posts`
3. **Partition key:** `id` (type: String)
4. **Table settings:** Select **"Customize settings"**
5. **Capacity mode:** `On-demand` ← IMPORTANT for free tier (no provisioned charges)
6. Click **Create table**

---

## STEP 3 — Create Lambda Function

### 3a. Create the function

1. Go to **AWS Console → Lambda → Create function**
2. Choose **Author from scratch**
3. **Function name:** `wanderlust-api`
4. **Runtime:** `Python 3.12`
5. **Architecture:** `x86_64`
6. Click **Create function**

### 3b. Upload the code

1. In the Lambda console, scroll to **Code source**
2. Click the file `lambda_function.py` in the editor
3. **Delete all existing code**
4. **Copy and paste** the entire contents of `backend/lambda_function.py`
5. Click **Deploy**

### 3c. Add Environment Variables

Go to **Configuration → Environment variables → Edit → Add**:

| Key | Value |
|---|---|
| `DYNAMODB_TABLE` | `wanderlust-posts` |
| `S3_BUCKET` | `wanderlust-images-<yourname>` |

Click **Save**.

### 3d. Set Execution Role Permissions

1. Go to **Configuration → Permissions**
2. Click the **Role name** link (opens IAM)
3. Click **Add permissions → Attach policies**
4. Search and attach these two policies:
   - `AmazonDynamoDBFullAccess`
   - `AmazonS3FullAccess`
5. Click **Add permissions**

### 3e. Increase Timeout

Go to **Configuration → General configuration → Edit**:
- **Timeout:** `15 seconds`
- Click **Save**

---

## STEP 4 — Create API Gateway

1. Go to **AWS Console → API Gateway → Create API**
2. Choose **HTTP API** → **Build**
3. **API name:** `wanderlust-api`
4. Click **Next → Next → Create**

### 4a. Add Lambda Integration

1. Go to **Integrations → Manage integrations → Create**
2. **Integration type:** Lambda
3. **Lambda function:** `wanderlust-api`
4. Click **Create**

### 4b. Add Routes

Go to **Routes → Create** and add these 4 routes, each pointing to your Lambda:

| Method | Path |
|---|---|
| GET | `/posts` |
| POST | `/posts` |
| DELETE | `/posts/{id}` |
| GET | `/upload-url` |

For each route:
- Click **Create**
- Enter Method + Path
- **Integration target:** your Lambda integration
- Click **Create**

### 4c. Enable CORS

Go to **CORS → Configure**:
- **Access-Control-Allow-Origin:** `*`
- **Access-Control-Allow-Headers:** `content-type`
- **Access-Control-Allow-Methods:** `GET, POST, DELETE, OPTIONS`
- Click **Save**

### 4d. Get Your API URL

Go to **Stages** — copy the **Invoke URL**. It looks like:
```
https://abc123xyz.execute-api.ap-south-1.amazonaws.com
```

---

## STEP 5 — Configure Your Website

Open `frontend/config.js` and fill in your values:

```javascript
const CONFIG = {
  API_URL: "https://abc123xyz.execute-api.ap-south-1.amazonaws.com",
  S3_BUCKET: "wanderlust-images-yourname",
  AWS_REGION: "ap-south-1",
};
```

---

## STEP 6 — Host the Website (Free)

### Option A: S3 Static Website Hosting (Easiest)

1. Create another S3 bucket: `wanderlust-website` (enable public access)
2. Go to **Properties → Static website hosting → Enable**
3. **Index document:** `index.html`
4. Upload all 3 files: `index.html`, `config.js`, `app.js`
5. Add a **bucket policy** for public read (same as Step 1a)
6. Your website URL: `http://wanderlust-website.s3-website.ap-south-1.amazonaws.com`

### Option B: Open locally
Just open `frontend/index.html` directly in your browser. Works fine!

---

## TESTING

Once configured, test these manually:

```
# 1. Test API Gateway is working
curl https://YOUR_URL/posts

# 2. Should return: {"items": []}
```

Then open the website and try adding a place!

---

## COST ESTIMATE (Free Tier)

| Service | Free Limit | Your Usage |
|---|---|---|
| Lambda | 1M requests/month | ~100 requests = $0 |
| API Gateway | 1M calls/month | ~100 calls = $0 |
| DynamoDB | 25 WCU, 25 RCU | On-demand ~$0 |
| S3 Storage | 5 GB | A few MB = $0 |

**Total: $0/month** for personal use ✅

---

## TROUBLESHOOTING

**CORS error in browser?**
→ Check API Gateway CORS is configured with `*`
→ Check Lambda returns the `Access-Control-Allow-Origin: *` header

**Image not showing after upload?**
→ Check S3 bucket policy allows public read (`s3:GetObject`)
→ Check S3 CORS configuration

**Lambda error (500)?**
→ Go to Lambda → Monitor → View CloudWatch logs
→ Check environment variables are set correctly

**"Could not load posts"?**
→ Verify API_URL in config.js matches exactly (no trailing slash)
→ Test the URL directly in browser: `YOUR_URL/posts`
