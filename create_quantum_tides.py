#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Quantum Tides - 量子潮汐
基于设计哲学的视觉表达
"""

from PIL import Image, ImageDraw, ImageFont, ImageFilter
import math
import random

def create_sine_wave(width, height, amplitude, frequency, phase, color):
    """创建正弦波"""
    wave = Image.new('RGBA', (width, height), (0, 0, 0, 0))
    draw = ImageDraw.Draw(wave)

    points = []
    for x in range(width):
        y = height // 2 + amplitude * math.sin(2 * math.pi * frequency * x / width + phase)
        points.append((x, y))

    if len(points) > 1:
        draw.line(points, fill=color, width=2)

    return wave

def draw_particle_diagram(draw, center_x, center_y, radius, color):
    """绘制粒子示意图"""
    # 中心点
    draw.ellipse([center_x-3, center_y-3, center_x+3, center_y+3],
                fill=color, outline=None)

    # 周围粒子
    for i in range(6):
        angle = 2 * math.pi * i / 6
        x = center_x + radius * math.cos(angle)
        y = center_y + radius * math.sin(angle)
        draw.ellipse([x-2, y-2, x+2, y+2],
                    fill=color, outline=None)

        # 连接线
        draw.line([center_x, center_y, x, y], fill=color, width=1)

def create_gradient_overlay(width, height):
    """创建渐变叠加"""
    gradient = Image.new('RGBA', (width, height), (0, 0, 0, 0))

    # 简单的渐变效果
    for x in range(width):
        for y in range(height):
            # 对角线渐变
            distance = (x / width + y / height) / 2
            alpha = int(10 * (1 - distance))
            if alpha > 0:
                gradient.putpixel((x, y), (0, 100, 150, alpha))

    return gradient

def main():
    # 画布尺寸
    width, height = 2560, 1440
    background_color = (10, 17, 40)  # #0a1128 深蓝色
    cyan_color = (0, 217, 255, 180)  # #00d9ff 青色
    white_color = (255, 255, 255, 220)

    print("=" * 60)
    print("量子潮汐 - Quantum Tides")
    print("=" * 60)
    print("设计哲学: 将量子力学的神秘转化为视觉诗歌")
    print("尺寸: {}x{} (QHD)".format(width, height))
    print("=" * 60)

    # 创建画布
    image = Image.new('RGB', (width, height), background_color)
    draw = ImageDraw.Draw(image)

    # 加载字体
    fonts_dir = "/Users/douba/.claude/skills/canvas-design/canvas-fonts/"
    try:
        title_font = ImageFont.truetype(fonts_dir + "WorkSans-Bold.ttf", 120)
        body_font = ImageFont.truetype(fonts_dir + "WorkSans-Regular.ttf", 36)
        mono_font = ImageFont.truetype(fonts_dir + "IBMPlexMono-Regular.ttf", 28)
    except Exception as e:
        print("字体加载错误:", e)
        title_font = ImageFont.load_default()
        body_font = ImageFont.load_default()
        mono_font = ImageFont.load_default()

    # 1. 创建多个相位移位的正弦波
    print("绘制量子波形...")
    waves = []
    for i in range(3):
        amplitude = 80 + i * 20
        frequency = 0.5 + i * 0.3
        phase = i * math.pi / 3

        wave_color = (0, 217, 255, 120 - i * 30)
        wave_image = create_sine_wave(width, height, amplitude, frequency, phase, wave_color)
        waves.append(wave_image)

        # 合并波形
        if i == 0:
            image = Image.alpha_composite(image.convert('RGBA'), wave_image)
        else:
            image = Image.alpha_composite(image, wave_image)

    draw = ImageDraw.Draw(image)

    # 2. 绘制粒子纠缠图
    print("绘制量子纠缠...")
    particles = [
        (400, 400, 80),
        (700, 600, 60),
        (width - 400, 400, 80),
        (width - 700, 600, 60)
    ]

    for x, y, radius in particles:
        draw_particle_diagram(draw, x, y, radius, (0, 217, 255, 150))

    # 3. 连接粒子的线条（表示量子纠缠）
    entanglements = [
        (400, 400, width - 400, 400),
        (700, 600, width - 700, 600)
    ]

    for x1, y1, x2, y2 in entanglements:
        # 虚线表示
        num_segments = 20
        for i in range(num_segments):
            if i % 2 == 0:
                start_x = x1 + (x2 - x1) * i / num_segments
                start_y = y1 + (y2 - y1) * i / num_segments
                end_x = x1 + (x2 - x1) * (i + 1) / num_segments
                end_y = y1 + (y2 - y1) * (i + 1) / num_segments
                draw.line([start_x, start_y, end_x, end_y],
                         fill=(0, 217, 255, 100), width=2)

    # 4. 添加概率云（随机点阵）
    print("绘制概率云...")
    for _ in range(200):
        x = random.randint(0, width)
        y = random.randint(0, height)
        # 在中心区域更密集
        center_x, center_y = width // 2, height // 2
        distance = math.sqrt((x - center_x) ** 2 + (y - center_y) ** 2)
        if distance < 500 and random.random() < 0.3:
            draw.ellipse([
                x - 1, y - 1, x + 1, y + 1
            ], fill=(0, 217, 255, random.randint(30, 80)))

    # 5. 添加条纹效果（表示波的干涉）
    print("添加波的干涉...")
    stripe_start = 0
    stripe_width = 40
    while stripe_start < width:
        alpha = int(15 * (1 + math.sin(2 * math.pi * stripe_start / 200)))
        overlay = Image.new('RGBA', (image.width, image.height), (0, 50, 100, alpha))
        mask = Image.new('L', (image.width, image.height), 0)
        mask_draw = ImageDraw.Draw(mask)
        mask_draw.rectangle([stripe_start, 0, stripe_start + stripe_width, height], fill=255)
        image.paste(overlay, (0, 0), mask)
        stripe_start += stripe_width * 2

    # 6. 添加文字
    print("添加文本层...")

    # 主标题
    title = "QUANTUM TIDE"
    title_bbox = draw.textbbox((0, 0), title, font=title_font)
    title_width = title_bbox[2] - title_bbox[0]
    title_x = (width - title_width) // 2
    title_y = 120

    # 添加阴影
    draw.text((title_x + 3, title_y + 3), title, font=title_font, fill=(0, 0, 0, 100))
    draw.text((title_x, title_y), title, font=title_font, fill=(255, 255, 255, 220))

    # 副标题
    subtitle = "Wave Function Collapse in Visual Form"
    subtitle_bbox = draw.textbbox((0, 0), subtitle, font=body_font)
    subtitle_width = subtitle_bbox[2] - subtitle_bbox[0]
    subtitle_x = (width - subtitle_width) // 2
    subtitle_y = title_y + 140

    draw.text((subtitle_x, subtitle_y), subtitle, font=body_font, fill=(0, 217, 255, 180))

    # 统计信息
    stats_text = "λ = 650nm | f = 4.6×10¹⁴ Hz | Energy = 3.0 eV"
    stats_bbox = draw.textbbox((0, 0), stats_text, font=mono_font)
    stats_width = stats_bbox[2] - stats_bbox[0]
    stats_x = (width - stats_width) // 2
    stats_y = height - 120

    draw.text((stats_x, stats_y), stats_text, font=mono_font, fill=(255, 255, 255, 150))

    # 坐标标注
    coords_1 = "(x₁, y₁) = (400, 400) | φ = π/3"
    coords_2 = "(x₂, y₂) = (2160, 400) | φ = -π/3"

    draw.text((50, height - 180), coords_1, font=mono_font, fill=(255, 255, 255, 120))
    draw.text((width - 600, height - 180), coords_2, font=mono_font, fill=(255, 255, 255, 120))

    # 边框
    border_width = 2
    draw.rectangle(
        [border_width, border_width, width - border_width, height - border_width],
        outline=(0, 217, 255, 100),
        width=border_width
    )

    # 7. 添加渐变叠加
    print("添加渐变叠加...")
    gradient_overlay = create_gradient_overlay(width, height)
    image = Image.alpha_composite(image, gradient_overlay)

    # 转换回RGB
    if image.mode == 'RGBA':
        image = image.convert('RGB')

    # 保存
    output_filename = "quantum_tides_masterpiece.png"
    image.save(output_filename, quality=95, dpi=(300, 300))
    print("=" * 60)
    print("✅ 量子潮汐视觉作品完成!")
    print("文件: " + output_filename)
    print("=" * 60)

if __name__ == "__main__":
    main()
