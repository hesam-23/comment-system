const express = require('express');
const path = require('path'); // مسیر فایل های استاتیک
const sanitizeHtml = require('sanitize-html');
const rateLimit = require('express-rate-limit');
const session = require('express-session');

// محدودیت ارسال کامنت
const commentLimiter = rateLimit({
    windowMs: 5 * 60 * 1000, // ۵ دقیقه
    max: 3, // هر IP فقط ۱ کامنت
    handler: (req, res) => {
        res.status(429).json({ 
            success: false, 
            message: "You're posting too quickly. Please try again later." 
        });
    }
});

const app = express();

// Session برای ادمین
app.use(session({
    secret: 'mySecretKey123',
    resave: false,
    saveUninitialized: true,
    cookie: { secure: false }
}));

// آرایه موقت برای ذخیره کامنت‌ها
const comments = [];

// اجازه خواندن داده‌های فرم
app.use(express.urlencoded({ extended: true }));
app.use(express.json());

// فایل‌های استاتیک
app.use(express.static(path.join(__dirname)));

// مسیر GET اصلی
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
});

// Middleware بررسی ادمین
function checkAdmin(req, res, next) {
    if (req.session.isAdmin) {
        next();
    } else {
        res.status(403).send('Access denied');
    }
}

// مسیر داشبورد ادمین
app.get('/dashboard', checkAdmin, (req, res) => {
    res.sendFile(path.join(__dirname, 'dashboard.html'));
});

// دریافت همه کامنت‌ها
app.get('/comment', (req, res) => {
    res.json({ comments }); 
});

// مسیر POST برای ثبت کامنت
app.post('/comment', commentLimiter, (req, res) => {
    let { name, message } = req.body;

    if (!name || !message) {
        return res.json({ success: false, message: "Please enter your name and message." });
    }

    // محدودیت طول پیام برای دمو رزومه
    if (message.length > 5) {
        return res.json({ 
            success: false, 
            message: "Message must be 5 characters or fewer.", 
            comments 
        });
    }

    // پاکسازی ورودی
    name = sanitizeHtml(name);
    message = sanitizeHtml(message);

    const newComment = { 
        name, 
        message, 
        date: new Date(), 
        approved: false
    };
    comments.push(newComment);

    console.log('دریافت شد:', newComment);
    res.json({ success: true, comments });
});

// تایید کامنت
app.post('/approve', checkAdmin, (req, res) => {
    const { index } = req.body;
    if (comments[index]) {
        comments[index].approved = true;
    }
    res.json({ comments: comments.filter(c => c.approved) });
});

// حذف کامنت
app.post('/delete', checkAdmin, (req, res) => {
    const { index } = req.body;
    if (comments[index]) {
        comments.splice(index, 1);
    }
    res.json({ success: true, comments: comments.filter(c => c.approved) });
});

// آمار کامنت‌ها
app.get('/stats', (req, res) => {
    const totalComments = comments.length;
    const approvedComments = comments.filter(c => c.approved).length;
    const pendingComments = totalComments - approvedComments;
    res.json({ totalComments, approvedComments, pendingComments });
});

// مسیر POST برای لاگین ادمین
app.post('/login', (req, res) => {
    const { password } = req.body;

    if (password === 'admin123') {
        req.session.isAdmin = true;
        res.json({ success: true });
    } else {
        res.json({ success: false });
    }
});

// اجرای سرور
app.listen(3000, () => {
    console.log('Server running on http://localhost:3000');
});