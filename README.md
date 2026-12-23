# Light a Wish

A Christmas sky where anyone can write a wish and light a lantern.

## Put it online

1. Create a new GitHub repository and upload everything in this folder.
2. On vercel.com choose **Add New > Project**, import the repository and press **Deploy**. Leave the settings as they are.
3. In the project, open **Storage**, create an **Upstash Redis** database and connect it to this project.
4. Open **Deployments** and **Redeploy** the latest one, so it picks up the database.
5. Light a lantern, then open the site on another device. If you see your wish there, you are ready to post.

If the page says "saved in this browser only", the database is not connected yet: repeat steps 3 and 4.

## Optional settings (Settings > Environment Variables, then redeploy)

- `ADMIN_KEY`: a long secret of your own, so you can remove any wish.
- `BLOCKED_WORDS`: extra words to refuse, separated by commas.
- `SITE_DOMAIN`: your custom domain, such as `wishes.example.com`, for the link preview on X.

## Remove a wish

Open `https://YOUR-SITE/api/wishes` to find the wish's `id`, then run:

```
curl -X DELETE https://YOUR-SITE/api/wishes -H "content-type: application/json" -d '{"id":"WISH_ID","key":"YOUR_ADMIN_KEY"}'
```

## Change things

Sample wishes, lantern colours and the X post text are at the top of the script in `src/index.html`.
Limits (wishes per visitor, lanterns shown) are at the top of `api/wishes.js`.
